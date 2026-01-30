export async function onRequest(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);

  // Only protect /api/ routes
  if (url.pathname.startsWith('/api/')) {
    const authHeader = request.headers.get('Authorization');

    if (!authHeader) {
      return new Response('Unauthorized', { status: 401 });
    }

    // Decode Base64 "Basic user:pass"
    const base64Credentials = authHeader.split(' ')[1];
    if (!base64Credentials) {
      return new Response('Bad Credentials', { status: 401 });
    }

    const [user, pass] = atob(base64Credentials).split(':');

    // Compare with Environment Variables
    if (user !== env.APP_USERNAME || pass !== env.APP_PASSWORD) {
      return new Response('Forbidden', { status: 403 });
    }
  }

  // Proceed to the actual function
  return next();
}