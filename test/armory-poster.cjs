// Run with test/rebirth.cjs <output> webgpu test test/armory-poster.cjs.
// The manifest override only exists in this browser. Never follow the link.
const assert = require('node:assert/strict');
module.exports = async (page, save) => {
  const state = () => page.evaluate(() => {
    const card = document.getElementById('aqSpon');
    const poster = card.querySelector('canvas'), img = card.querySelector('img');
    return {
      label: card.querySelector('.aq-sponlbl').textContent,
      pitch: card.querySelector('.aq-sponart').textContent,
      link: card.getAttribute('href'), rel: card.getAttribute('rel'),
      alt: img?.alt, width: img?.naturalWidth,
      poster: poster && [poster.width,poster.height],
      filled: poster && poster.getContext('2d').getImageData(96,48,1,1).data[3] === 255
    };
  });
  const normal = await state();
  assert.deepEqual(normal.poster,[512,256]);
  assert.ok(normal.filled && !normal.link);
  let requests=0;
  const sponsor={name:'Test sponsor',image:'ads/sponsors/TEMPLATE-1024x512.png',url:'https://example.com/'};
  await page.route('**/ads/sponsors.json', r=>{
    requests++;
    return r.fulfill({json:{armory:sponsor,spawn:sponsor}});
  });
  const visit = async url => {
    await page.goto(url);
    await page.waitForFunction(()=>window.NQ_READY,null,{timeout:300000});
    await page.evaluate(()=>NQ.noLoop(true));
  };
  const url = new URL(page.url());
  url.searchParams.set('ads','demo');
  await visit(url.href);
  const demo=await state();
  assert.equal(requests,0);
  assert.match(demo.pitch,/AD HERE/);
  assert.ok(!demo.poster && !demo.link);
  url.searchParams.delete('ads');
  await visit(url.href);
  await page.waitForFunction(()=>document.querySelector('#aqSpon img')?.naturalWidth);
  const booked=await state();
  assert.equal(requests,1);
  assert.equal(booked.link,sponsor.url);
  assert.equal(booked.alt,sponsor.name);
  assert.equal(booked.width,1024);
  assert.ok(!booked.poster);
  assert.match(booked.rel,/noopener sponsored/);
  save('armory-poster',{normal,demo,booked});
};
