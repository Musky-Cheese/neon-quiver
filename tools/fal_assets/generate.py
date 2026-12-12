"""Small, resumable fal queue client. Costs are integer thousandths of a USD."""
import argparse
import csv
import json
import math
import os
import sqlite3
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
RECIPES = json.loads((HERE / 'concepts.json').read_text())
# (endpoint, expected milli-USD, conservative upper reservation, advertised USD/unit)
MODELS = {
    'flux': ('fal-ai/flux-2-pro', 30, 60, 0.03),
    'hunyuan': ('fal-ai/hunyuan-3d/v3.1/pro/image-to-3d', 700, 1100, 0.02),
    'trellis': ('fal-ai/trellis-2', 350, 350, 0.05),
}
CAP = 5000


def credential():
    value = os.environ.get('FAL_KEY')
    if not value and os.name == 'nt':
        import winreg
        try:
            with winreg.OpenKey(winreg.HKEY_CURRENT_USER, 'Environment') as env:
                value = winreg.QueryValueEx(env, 'FAL_KEY')[0]
        except OSError:
            pass
    if not value or not value.strip():
        raise SystemExit('FAL_KEY is unavailable.')
    return value.strip()


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def payload(model, asset, source=None):
    recipe = RECIPES[asset]
    if model == 'flux':
        return dict(prompt=recipe['description'] + ' ' + RECIPES['common'],
                    image_size={'width': 1024, 'height': 1024}, seed=recipe['seed'], output_format='png')
    if model == 'hunyuan':
        return dict(input_image_url=source, generate_type='Normal', enable_pbr=True)
    if model == 'trellis':
        return dict(image_url=source, resolution='1536', texture_size='2048',
                    decimation_target=100000, seed=recipe['seed'], remesh=True)
    raise ValueError('Unsupported model')


class Run:
    def __init__(self, work, cap=CAP):
        if not 0 < cap <= 9000:
            raise ValueError('Expected 1 to 9000 milli-USD')
        self.cap = cap
        self.work = work.resolve()
        self.work.mkdir(parents=True, exist_ok=True)
        self.db = sqlite3.connect(self.work / 'private.sqlite', timeout=20, isolation_level=None)
        self.rates = {}
        self.db.executescript("""
        CREATE TABLE IF NOT EXISTS jobs (
          name TEXT PRIMARY KEY, endpoint TEXT, estimate INTEGER, reserve INTEGER,
          state TEXT, status_url TEXT, response_url TEXT, media TEXT);
        CREATE TABLE IF NOT EXISTS rates (name TEXT PRIMARY KEY, usd_per_unit REAL);
        CREATE TABLE IF NOT EXISTS budget (id INTEGER PRIMARY KEY, cap INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS events (
          id INTEGER PRIMARY KEY, utc TEXT DEFAULT CURRENT_TIMESTAMP, name TEXT,
          action TEXT, code TEXT, units TEXT);
        """)
        # A resumed job cannot raise the original ceiling, even with a new CLI flag.
        self.db.execute('INSERT OR IGNORE INTO budget VALUES (1, ?)', (cap,))
        self.cap = min(cap, self.db.execute('SELECT cap FROM budget WHERE id=1').fetchone()[0])

    def reserve(self, name, model):
        endpoint, estimate, limit, _ = MODELS[model]
        with self.db:
            self.db.execute('BEGIN IMMEDIATE')
            for job, booked, units in self.db.execute('''SELECT j.name,j.reserve,e.units FROM jobs j JOIN events e
                   ON e.name=j.name WHERE e.action='result' AND e.units IS NOT NULL'''):
                if round(float(units)*self.rate(job)*1000,6) > booked:
                    raise SystemExit('Unexpected billing units. Check usage before any more submissions.')
            used = self.db.execute('SELECT coalesce(sum(reserve),0) FROM jobs').fetchone()[0]
            if used + limit > self.cap:
                raise SystemExit('Budget blocked. No inference submitted.')
            if self.db.execute('SELECT 1 FROM jobs WHERE name=?', (name,)).fetchone():
                raise SystemExit('Existing job. Use collect instead of resubmitting.')
            self.db.execute("INSERT INTO jobs VALUES (?,?,?,?,'reserved',NULL,NULL,NULL)",
                            (name, endpoint, estimate, limit))
            self.db.execute('INSERT INTO rates VALUES (?,?)', (name, self.rates.get(model, MODELS[model][3])))

    def rate(self, job):
        row = self.db.execute('SELECT usd_per_unit FROM rates WHERE name=?', (job,)).fetchone()
        return row[0] if row else MODELS[job.split('-')[-1]][3]

    def call(self, name, action, url, body=None):
        parts = urllib.parse.urlsplit(url)
        media = action == 'download'
        allowed = (parts.hostname or '').endswith(('.fal.media', '.fal.ai')) or parts.hostname in (
            'fal.media', 'storage.googleapis.com')
        if parts.scheme != 'https' or parts.port or parts.username or parts.password or not (
                allowed if media else parts.hostname in ('api.fal.ai', 'queue.fal.run')):
            raise SystemExit('Unexpected endpoint refused')
        headers = {} if media else {'Authorization': 'Key ' + credential()}
        if body is not None:
            headers['Content-Type'] = 'application/json'
        event = self.db.execute('INSERT INTO events(name,action,code) VALUES(?,?,?)',
                                (name, action, 'pending')).lastrowid
        code, units = 'transport error', None
        try:
            req = urllib.request.Request(url, json.dumps(body).encode() if body is not None else None, headers)
            with urllib.request.build_opener(NoRedirect()).open(req, timeout=120) as r:
                code = str(r.status)
                try:
                    value = float(r.headers.get('x-fal-billable-units'))
                    if math.isfinite(value) and value >= 0:
                        units = value
                except (TypeError, ValueError):
                    pass
                raw = r.read(256 * 1024 * 1024)
                return raw if media else json.loads(raw)
        except urllib.error.HTTPError as exc:
            code = str(exc.code)
        except Exception as exc:
            code = type(exc).__name__
        finally:
            self.db.execute('UPDATE events SET code=?, units=? WHERE id=?', (code, units, event))
        raise SystemExit(f'{name} {action} failed ({code}). No automatic resubmission.')

    def price(self, model):
        endpoint = MODELS[model][0]
        result = self.call(model, 'pricing', 'https://api.fal.ai/v1/models/pricing?endpoint_id='+endpoint)
        row = next(r for r in result['prices'] if r['endpoint_id'] == endpoint)
        rate = float(row['unit_price'])
        if row['currency'] != 'USD' or not 0 < rate <= MODELS[model][3]:
            raise SystemExit('Review changed pricing before submission.')

        self.rates[model] = rate
        print(model, 'USD per unit', rate, flush=True)

    def submit(self, model, asset):
        if model not in self.rates:
            self.price(model)
        name = asset+'-'+model
        source = None
        if model != 'flux':
            row = self.db.execute('SELECT media FROM jobs WHERE name=?', (asset+'-flux',)).fetchone()
            if not row or not row[0]:
                raise SystemExit('Collect a concept first.')
            source = row[0]
        data = payload(model, asset, source)
        credential()
        self.reserve(name, model)
        obj = self.call(name, 'submit', 'https://queue.fal.run/'+MODELS[model][0], data)
        self.db.execute("UPDATE jobs SET state='queued',status_url=?,response_url=? WHERE name=?",
                        (obj['status_url'], obj['response_url'], name))
        print(name, 'submitted', flush=True)

    def collect(self, name):
        model = name.split('-')[-1]
        state, status, result, media = self.db.execute(
            'SELECT state,status_url,response_url,media FROM jobs WHERE name=?', (name,)).fetchone()
        if state == 'saved':
            return True
        if not status:
            raise SystemExit('Uncertain submission. Reconcile in the fal dashboard.')
        if not media:
            info = self.call(name, 'status', status)
            if info['status'] in ('IN_QUEUE','IN_PROGRESS'):
                print(name, info['status'], flush=True)
                return False
            if info['status'] != 'COMPLETED':
                raise SystemExit('Review job status in the fal dashboard.')
            data = self.call(name, 'result', result)
            media = (data['images'][0] if model == 'flux' else data['model_glb'])['url']
            self.db.execute("UPDATE jobs SET state='generated',media=? WHERE name=?", (media, name))
        raw = self.call(name, 'download', media)
        if not raw.startswith(b'\x89PNG' if model == 'flux' else b'glTF'):
            raise SystemExit('Unexpected output format')
        file = self.work / (name + ('.png' if model == 'flux' else '.glb'))
        file.write_bytes(raw)
        self.db.execute("UPDATE jobs SET state='saved' WHERE name=?", (name,))
        print(name, 'saved', len(raw), flush=True)
        return True

    def export(self, path):
        # Only include public fields. Queue and signed media URLs stay in SQLite.
        costs = {}
        for job, estimate in self.db.execute('SELECT name, estimate FROM jobs'):
            rate = self.rate(job)
            result = self.db.execute("""SELECT units FROM events WHERE name=? AND action='result'
                                        AND units IS NOT NULL ORDER BY id DESC LIMIT 1""", (job,)).fetchone()
            units = float(result[0]) if result else None
            costs[job] = (units, rate, rate * units if result else estimate / 1000)
        with path.open('w', newline='', encoding='utf8') as f:
            writer = csv.writer(f)
            writer.writerow(['id', 'utc', 'job', 'action', 'http', 'job_units', 'usd_per_unit', 'estimated_usd'])
            for event in self.db.execute('SELECT id,utc,name,action,code FROM events ORDER BY id'):
                _, _, job, action, _ = event
                units, rate, charge = costs[job] if action == 'submit' else ('', '', 0)
                writer.writerow([*event, units, rate, '%.4f' % charge])

    def report(self):
        rows = self.db.execute("""SELECT name,endpoint,estimate,reserve,state,
              (SELECT units FROM events WHERE events.name=jobs.name AND action='result' ORDER BY id DESC LIMIT 1)
              FROM jobs""").fetchall()
        total = 0
        for name, endpoint, estimate, reserve, state, units in rows:
            rate = self.rate(name)
            cost = float(units) * rate if units is not None else estimate / 1000
            total += cost
            print(name, state, units or 'unknown', 'units, estimated $%.3f' % cost)
        print('Estimated total $%.3f' % total)
        print('Planned $%.3f, reserved $%.3f of $%.3f' %
              (sum(r[2] for r in rows)/1000, sum(r[3] for r in rows)/1000, self.cap/1000))
        return rows


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=['pricing', 'submit', 'collect', 'report'])
    parser.add_argument('--work', type=Path, default=HERE.parents[1]/'build'/'fal')
    parser.add_argument('--model', choices=MODELS)
    parser.add_argument('--assets', nargs='+', choices=[k for k in RECIPES if k!='common'])
    parser.add_argument('--wait', type=int, default=0, help='Maximum poll time in seconds')
    parser.add_argument('--csv', type=Path, help='Export redacted request ledger')
    parser.add_argument('--spend', action='store_true')
    parser.add_argument('--cap-milli', type=int, default=CAP, help='Ledger maximum in thousandths of a US dollar')
    args = parser.parse_args()
    run = Run(args.work, args.cap_milli)
    if args.action == 'pricing':
        for m in ([args.model] if args.model else MODELS):
            run.price(m)
    if args.action == 'submit':
        if not args.assets or not args.model or not args.spend:
            parser.error('Submission requires --assets --model and --spend')
        run.price(args.model)
        for a in args.assets:
            run.submit(args.model, a)
    if args.action == 'collect':
        deadline = time.monotonic() + args.wait
        pending = [n for n, in run.db.execute("SELECT name FROM jobs WHERE state!='saved'")
                   if (not args.model or n.endswith('-'+args.model)) and
                   (not args.assets or n.split('-')[0] in args.assets)]
        while pending:
            pending = [n for n in pending if not run.collect(n)]
            if not pending or time.monotonic() >= deadline:
                break
            time.sleep(15)
    run.report()
    if args.csv:
        run.export(args.csv)
