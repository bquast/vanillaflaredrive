export async function onRequest(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);

  // Only protect /api/ routes
  if (url.pathname.startsWith('/api/')) {
    let authString = null;

    // 1. Try Authorization Header (App)
    const authHeader = request.headers.get('Authorization');
    if (authHeader && authHeader.startsWith('Basic ')) {
      authString = authHeader.split(' ')[1];
    }

    // 2. Try Cookie (Browser / Direct Links)
    if (!authString) {
      const cookieHeader = request.headers.get('Cookie');
      if (cookieHeader) {
        const match = cookieHeader.match(/app_auth=([^;]+)/);
        if (match) authString = match[1];
      }
    }

    if (!authString) {
      return new Response('Unauthorized', { status: 401 });
    }

    try {
      // Decode Base64 safely
      const decoded = atob(authString);
      const [user, pass] = decoded.split(':');

      // Check Environment Variables
      if (user !== env.APP_USERNAME || pass !== env.APP_PASSWORD) {
        return new Response('Forbidden: Wrong Credentials', { status: 403 });
      }
    } catch (e) {
      // Return 401 instead of 400 to prompt re-login nicely
      return new Response('Invalid Auth Format', { status: 401 });
    }
  }

  return next();
}