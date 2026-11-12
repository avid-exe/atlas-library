// Only for anonymous, public reads. Never use for admin data or mutations.
// No stale-while-revalidate: an expired response must fetch fresh data.
export function liveResponse(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: status === 200 ? {
      'Cache-Control': 'public, max-age=0, must-revalidate',
      'Vercel-CDN-Cache-Control': 'public, s-maxage=5, must-revalidate',
    } : {
      'Cache-Control': 'no-store',
      'Vercel-CDN-Cache-Control': 'no-store',
    },
  });
}
