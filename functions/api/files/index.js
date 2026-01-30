export async function onRequestGet(context) {
  const { env } = context;
  
  // List objects in the bucket
  const list = await env.MY_BUCKET.list();
  
  // Return just the keys and metadata needed
  const files = list.objects.map(obj => ({
    key: obj.key,
    size: obj.size,
    uploaded: obj.uploaded
  }));

  return new Response(JSON.stringify(files), {
    headers: { 'Content-Type': 'application/json' }
  });
}

export async function onRequestPost(context) {
  const { request, env } = context;

  // Parse the multipart form data
  const formData = await request.formData();
  const file = formData.get('file');

  if (!file) {
    return new Response('No file uploaded', { status: 400 });
  }

  // Save to R2
  // We use the filename as the key
  await env.MY_BUCKET.put(file.name, file.stream(), {
    httpMetadata: {
      contentType: file.type,
    },
  });

  return new Response(JSON.stringify({ message: 'Uploaded' }), {
    headers: { 'Content-Type': 'application/json' }
  });
}