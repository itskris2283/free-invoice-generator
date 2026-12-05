interface Env {
  ASSETS: {
    fetch(request: Request): Promise<Response>;
  };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/ai' && request.method === 'POST') {
      return new Response(
        JSON.stringify({
          error: 'Not Implemented',
          message: 'AI functionality is coming in Stage 2.',
        }),
        {
          status: 501,
          headers: {
            'Content-Type': 'application/json',
            'Cache-Control': 'no-store',
          },
        }
      );
    }

    return env.ASSETS.fetch(request);
  },
};
