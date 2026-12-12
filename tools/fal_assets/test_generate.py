"""Offline budget and privacy tests. No credential or live request required."""
import csv
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from generate import Run


class BudgetTests(unittest.TestCase):
    def setUp(self):
        root = Path(__file__).resolve().parents[2] / 'build'
        root.mkdir(exist_ok=True)
        tmp = tempfile.TemporaryDirectory(dir=root)
        self.addCleanup(tmp.cleanup)
        self.runbook = Run(Path(tmp.name))
        self.addCleanup(self.runbook.db.close)

    def test_transaction_survives_restart_and_rejects_duplicate(self):
        r = self.runbook
        for i in range(4):
            r.reserve(str(i)+'-hunyuan', 'hunyuan')
        with self.assertRaisesRegex(SystemExit, 'Existing job'):
            r.reserve('1-hunyuan', 'flux')
        r.reserve('x-trellis', 'trellis')
        again = Run(r.work)
        self.addCleanup(again.db.close)
        with self.assertRaisesRegex(SystemExit, 'Budget blocked'):
            again.reserve('y-trellis', 'trellis')
        self.assertEqual(again.db.execute('SELECT sum(reserve) FROM jobs').fetchone()[0], 4750)

    def test_unexpected_units_halt_new_jobs(self):
        r = self.runbook
        r.reserve('police-trellis', 'trellis')
        r.db.execute("INSERT INTO events(name,action,code,units) VALUES('police-trellis','result','200','8.0')")
        with self.assertRaisesRegex(SystemExit, 'Unexpected billing units'):
            r.reserve('vending-trellis', 'trellis')

    def test_cap_persists(self):
        r = Run(self.runbook.work, 9000)
        self.addCleanup(r.db.close)
        self.assertEqual(r.cap, 5000)
        with self.assertRaises(ValueError):
            Run(r.work, 9001)

    def test_changed_price_refuses_inference(self):
        r = self.runbook
        prices = [{'endpoint_id': 'fal-ai/flux-2-pro', 'unit_price': 0.04, 'currency': 'USD'}]
        with patch.object(r, 'call', return_value={'prices': prices}) as call:
            with self.assertRaisesRegex(SystemExit, 'pricing'):
                r.submit('flux', 'cart')
            self.assertEqual(call.call_count, 1)
            self.assertEqual(call.call_args.args[1], 'pricing')

    def test_unexpected_host(self):
        with self.assertRaisesRegex(SystemExit, 'refused'):
            self.runbook.call('test','submit','https://queue.fal.run.invalid/')

    def test_cost_attributed_once_without_urls(self):
        r = self.runbook
        r.rates['trellis'] = 0.04
        r.reserve('cart-trellis','trellis')
        r.db.execute("UPDATE jobs SET media='private-download-link'")
        r.db.executemany("""INSERT INTO events(name,action,code,units)
                            VALUES('cart-trellis',?,'200',?)""",
                         [('submit',None),('status',None),('result','7.0'),('download',None)])
        file = r.work / 'requests.csv'
        r.export(file)
        self.assertNotIn('private-download-link',file.read_text())
        with file.open(newline='') as f:
            self.assertEqual([float(x['estimated_usd']) for x in csv.DictReader(f)], [.28,0,0,0])


if __name__ == '__main__':
    unittest.main()
