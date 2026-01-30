// Helper to reconstruct the full key from the path array
function getKey(params) {
  // params.path is an array like ['my-folder', 'file.txt']
  return params.path ? params.path.join('/') : null;
}

export async function onRequestGet(context) {
  const { env, params } = context;
  const key = getKey(params);

  if (!key) return new Response('Missing key', { status: 400 });

  const object = await env.MY_BUCKET.get(key);
  if (!object) return new Response('File not found', { status: 404 });

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('etag', object.httpEtag);
  headers.set('Cache-Control', 'public, max-age=86400'); // Cache for performance

  return new Response(object.body, { headers });
}

// NEW: Handle saving text files
export async function onRequestPut(context) {
  const { request, env, params } = context;
  const key = getKey(params);

  if (!key) return new Response('Missing key', { status: 400 });

  // Read the new content from the request body
  const content = await request.text();

  // Save to R2 (preserve content type as text/plain)
  await env.MY_BUCKET.put(key, content, {
    httpMetadata: { contentType: 'text/plain' }
  });

  return new Response(JSON.stringify({ message: 'Saved' }), {
    headers: { 'Content-Type': 'application/json' }
  });
}

export async function onRequestDelete(context) {
  const { env, params } = context;
  const key = getKey(params);

  await env.MY_BUCKET.delete(key);

  return new Response(JSON.stringify({ message: 'Deleted' }));
}