import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server'

const isPublicRoute = createRouteMatcher([
  '/sign-in(.*)',
  '/sign-up(.*)',
  '/',
  '/api/inngest',
  // Legal pages, read by visitors and by the social networks' reviewers.
  '/confidentialite',
  '/conditions',
  '/suppression-des-donnees',
  // Sebpay calls these without a session; each route verifies the HMAC signature.
  '/api/billing/webhook',
  '/api/credits/webhook',
  // OAuth providers (Instagram/Facebook/LinkedIn/...) redirect here cross-site:
  // Clerk's session is not guaranteed on this request. The route authenticates
  // via the HMAC-signed `state` parameter instead.
  '/api/channel/callback',
  // Clerk UserProfile generates internal sub-routes under /settings
  '/settings(.*)',
])

export default clerkMiddleware(async (auth, req) => {
  if (!isPublicRoute(req)) {
    await auth.protect()
  }
})

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    // Always run for API routes
    '/(api|trpc)(.*)',
    // Always run for Clerk-specific frontend API routes
    '/__clerk/(.*)',
  ],
}