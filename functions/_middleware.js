export async function onRequest(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);

  // Only protect /api/ routes
  if (url.pathname.startsWith('/api/')) {
    let authString = null;

    // 1. Try Authorization Header (used by the App UI)
    const authHeader = request.headers.get('Authorization');
    if (authHeader) {
      authString = authHeader.split(' ')[1];
    }

    // 2. Try Cookie (used by Browser Direct Links/Downloads)
    if (!authString) {
      const cookieHeader = request.headers.get('Cookie');
      if (cookieHeader && cookieHeader.includes('app_auth=')) {
        // Extract the value of 'app_auth'
        const match = cookieHeader.match(/app_auth=([^;]+)/);
        if (match) authString = match[1];
      }
    }

    if (!authString) {
      return new Response('Unauthorized', { status: 401 });
    }

    // Validate Credentials
    try {
      const [user, pass] = atob(authString).split(':');

      if (user !== env.APP_USERNAME || pass !== env.APP_PASSWORD) {
        return new Response('Forbidden', { status: 403 });
      }
    } catch (e) {
      return new Response('Invalid Credentials', { status: 400 });
    }
  }

  return next();
}