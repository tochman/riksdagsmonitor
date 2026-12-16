# Anomaly Detection: article feed (US-0210)

No automatic detection is added (Q1). Two guards in the deploy catch unusual changes to the feed:

| Unusual change | What happens |
|---|---|
| An article with text changes, and no reason is recorded | The run shows a warning that names the article. The deploy goes on |
| More than 50 articles differ at once | Nobody is notified of them. Readers find them in the index |

Both were tested before the deploy. Neither has been seen live, since the first deploy had no earlier feed to compare with.
