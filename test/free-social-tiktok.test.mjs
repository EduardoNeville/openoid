// Offline contract test for tiktok--oembed.
//
// Payloads below are recorded from https://www.tiktok.com/oembed on 2026-12-14
// (see reports/audit/video.md D1): the 200 for a real video carries no title,
// author or thumbnail, and TikTok answers 400 for an id that is not numeric.
// fetch and DNS are stubbed, so the test never touches the network.
import assert from 'node:assert/strict';
import dns from 'node:dns/promises';
import { SOCIAL_HANDLERS } from '../src/free-social.mjs';

const handler = SOCIAL_HANDLERS['tiktok--oembed'];
const REAL_URL = 'https://www.tiktok.com/@scout2015/video/6718335390845095173';

const VIDEO_200 = {
  version: '1.0', type: 'video', width: '325', height: '578',
  html: '<iframe height="578" width="325" src="https://www.tiktok.com/player/v1/6718335390845095173?embed_from=oembed" frameborder="0" allowfullscreen loading="lazy"></iframe>',
  provider_url: 'https://www.tiktok.com', provider_name: 'TikTok',
  embed_product_id: '6718335390845095173', embed_type: 'video',
};
const MALFORMED_400 = { message: 'Something went wrong', code: 400 };

const realLookup = dns.lookup;
const realFetch = globalThis.fetch;
let fetched = 0;
dns.lookup = async () => [{ address: '93.184.216.34', family: 4 }];
const serve = (status, body) => {
  fetched = 0;
  globalThis.fetch = async () => {
    fetched++;
    return new Response(typeof body === 'string' ? body : JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' },
    });
  };
};

let pass = 0;
const ok = async (label, fn) => { await fn(); pass++; console.log(`PASS  ${label}`); };
const rejects = async (label, code, fn) => {
  await assert.rejects(fn, (err) => {
    assert.equal(err.code, code, `${label}: expected ${code}, got ${err.code} (${err.message})`);
    return true;
  });
};

try {
  await ok('recorded 200 without a title still returns the embed, with no invented metadata', async () => {
    serve(200, VIDEO_200);
    const out = await handler({ url: REAL_URL });
    assert.equal(out.url, REAL_URL, 'url is not the input URL');
    assert.equal(out.title, null, 'title was invented');
    assert.equal(out.author, null, 'author was invented');
    assert.equal(out.thumbnail, null, 'thumbnail was invented');
    assert.equal(out.width, 325, 'width is not an integer (oEmbed types it as one)');
    assert.equal(out.height, 578, 'height is not an integer');
    assert.equal(out.provider, 'TikTok');
    assert.equal(out.html, VIDEO_200.html, 'embed html is not passed through');
    assert.equal(fetched, 1, 'expected exactly one upstream call');
  });

  await ok('a padded URL is trimmed before the upstream call and echoed trimmed', async () => {
    serve(200, VIDEO_200);
    const out = await handler({ url: `  ${REAL_URL}  ` });
    assert.equal(out.url, REAL_URL, 'padded url was echoed back untrimmed');
    assert.equal(fetched, 1);
  });

  await ok('invented id /video/1 -> not_found, without an upstream call', async () => {
    serve(200, VIDEO_200);
    await rejects('invented id', 'not_found', () => handler({ url: 'https://www.tiktok.com/@scout2015/video/1' }));
    assert.equal(fetched, 0, 'an invented id was relayed upstream');
  });

  await ok('a profile URL is not a video URL -> invalid_input, without an upstream call', async () => {
    serve(200, { ...VIDEO_200, type: 'rich', embed_type: 'profile' });
    await rejects('profile url', 'invalid_input', () => handler({ url: 'https://www.tiktok.com/@scout2015' }));
    assert.equal(fetched, 0, 'a profile URL was relayed upstream');
  });

  await ok('a non-TikTok host -> invalid_input, without an upstream call', async () => {
    serve(200, VIDEO_200);
    await rejects('wrong host', 'invalid_input', () => handler({ url: 'https://example.com/@scout2015/video/6718335390845095173' }));
    assert.equal(fetched, 0, 'a foreign host was relayed upstream');
  });

  await ok('recorded 400 malformed -> typed upstream_error carrying the status', async () => {
    serve(400, MALFORMED_400);
    await assert.rejects(handler({ url: REAL_URL }), (err) => {
      assert.equal(err.code, 'upstream_error', `expected upstream_error, got ${err.code} (${err.message})`);
      assert.equal(err.details?.status, 400, 'upstream status was dropped');
      assert.ok(!/\n\s+at .*\.mjs:\d+/.test(String(err.message)), 'stack trace in error message');
      return true;
    });
  });

  await ok('a 200 with an empty body is not a success', async () => {
    serve(200, {});
    await rejects('empty 200', 'not_found', () => handler({ url: REAL_URL }));
  });

  await ok('a 200 with an HTML error page is not parsed as data', async () => {
    serve(200, '<html><body>oops</body></html>');
    await rejects('html 200', 'upstream_invalid', () => handler({ url: REAL_URL }));
  });
  await ok('a trailing slash after the id is still the same video', async () => {
    serve(200, VIDEO_200);
    const out = await handler({ url: `${REAL_URL}/` });
    assert.equal(out.html, VIDEO_200.html);
    assert.equal(fetched, 1);
  });

  await ok('http is refused: the message promises https', async () => {
    serve(200, VIDEO_200);
    await rejects('http', 'invalid_input', () => handler({ url: REAL_URL.replace('https://', 'http://') }));
    assert.equal(fetched, 0);
  });

  await ok('the looser proof is TikTok only: YouTube still needs a title or thumbnail', async () => {
    serve(200, VIDEO_200);
    await rejects('youtube html only', 'not_found', () => SOCIAL_HANDLERS['youtube--video-metadata']({ url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' }));
  });
} finally {
  dns.lookup = realLookup;
  globalThis.fetch = realFetch;
}

console.log(`\nAll free-social-tiktok.test.mjs assertions passed (${pass} cases).`);
