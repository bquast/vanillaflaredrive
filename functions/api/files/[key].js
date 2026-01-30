export async function onRequestGet(context) {
  const { env, params } = context;
  const key = params.key;

  const object = await env.MY_BUCKET.get(key);

  if (!object) {
    return new Response('File not found', { status: 404 });
  }

  // Set appropriate headers for download/viewing
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('etag', object.httpEtag);

  return new Response(object.body, {
    headers,
  });
}

export async function onRequestDelete(context) {
  const { env, params } = context;
  const key = params.key;

  await env.MY_BUCKET.delete(key);

  return new Response(JSON.stringify({ message: 'Deleted' }), {
    headers: { 'Content-Type': 'application/json' }
  });
}