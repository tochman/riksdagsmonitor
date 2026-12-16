# Tracing: article feed (US-0210)

Not applicable. The feed is static files served by Netlify, so a request passes through no service of ours that could be traced.

An article can be followed from source to feed by its id and version: the files under `analysis/daily/<date>/<type>/`, then `/feed/v1/articles/<id>.json`, then the line for the article in the feed's index.
