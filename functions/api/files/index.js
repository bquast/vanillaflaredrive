export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  
  // Get the current folder path (prefix) from the URL query
  const prefix = url.searchParams.get('prefix') || '';
  
  // List with delimiter to group files into "folders"
  const list = await env.MY_BUCKET.list({
    prefix: prefix,
    delimiter: '/',
    include: ['customMetadata', 'httpMetadata'] // Get content-type for previews
  });
  
  // Transform R2 "delimitedPrefixes" into our folder structure
  const folders = list.delimitedPrefixes.map(p => ({
    name: p.replace(prefix, '').replace('/', ''), // Clean name for display
    prefix: p, // Full path for API
    isFolder: true
  }));

  // Transform R2 objects into files
  const files = list.objects.map(obj => ({
    name: obj.key.replace(prefix, ''), // Display name
    key: obj.key, // Full path
    size: obj.size,
    uploaded: obj.uploaded,
    isFolder: false,
    type: obj.httpMetadata?.contentType || 'application/octet-stream'
  }));

  // Remove the "placeholder" folder file itself if it exists (e.g. "photos/")
  const filteredFiles = files.filter(f => f.name !== '');

  return new Response(JSON.stringify({ items: [...folders, ...filteredFiles] }), {
    headers: { 'Content-Type': 'application/json' }
  });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const formData = await request.formData();
  
  const file = formData.get('file');
  const folderPath = formData.get('folderPath') || ''; // Get target folder
  const isCreateFolder = formData.get('isCreateFolder') === 'true';

  if (isCreateFolder) {
    // Create a 0-byte object with a trailing slash to act as a folder
    const folderName = formData.get('folderName');
    if (!folderName) return new Response('Missing folder name', { status: 400 });
    
    // Ensure standard format: "path/to/folder/"
    const key = folderPath + folderName + (folderName.endsWith('/') ? '' : '/');
    
    await env.MY_BUCKET.put(key, '');
    return new Response(JSON.stringify({ message: 'Folder created' }));
  }

  if (!file) return new Response('No file uploaded', { status: 400 });

  // Upload file with full path
  const key = folderPath + file.name;
  
  await env.MY_BUCKET.put(key, file.stream(), {
    httpMetadata: { contentType: file.type },
  });

  return new Response(JSON.stringify({ message: 'Uploaded' }));
}