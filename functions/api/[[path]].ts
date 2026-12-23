// Service binding keeps the game Worker private and WebSockets on the Pages origin.
export const onRequest: PagesFunction<{ GAME: Fetcher }> = ({ request, env }) => env.GAME.fetch(request)
