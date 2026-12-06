# Review a Giky media rate ceiling in Trigger.dev

A read-only [Trigger.dev](https://trigger.dev/) task for creative operations. Store a model's unit-price ceiling with a media brief. Before a producer approves the brief, pass that ceiling and the precise pricing scope to the task. It reads the [Giky API](https://gikyapi.com/) public model catalog with no key and returns `within_ceiling` or `hold_for_review`. Route the latter to the existing approval step before anyone submits a media job.

## Add the task

Use an existing Trigger.dev Node 22 project and copy `src/trigger/rate-ceiling.js` into a configured task directory. Pin `@trigger.dev/sdk` 4.9.3 and `zod` 3.25.76 to reproduce this example. The application triggers `giky-rate-ceiling` with the scope obtained from a catalog row. For an offline check of the registered handler, clone this source, install its locked dependencies with `npm ci`, and run `npm test`. The tests replace the network boundary with synthetic responses.

Example synthetic payload:

```json
{"model":"synthetic-video","operation":"image-to-video","resolution":"720p","duration":5,"unit":"second","when":{"mode":"standard","audio":false},"currency":"USD","maximum":"0.125"}
```

A matching catalog row of `0.125000000000` yields `within_ceiling`; `0.125000000001` yields `hold_for_review`. The decimal comparison is exact. Unknown, duplicate, disabled or differently denominated rates stop the task and require a producer's review. The configured retries are for temporary upstream errors such as throttling and 5xx. All other HTTP rejections stop the run.

The sample checks a published unit rate only. It does not estimate the full bill, make a reservation, launch generation, or download media. Giky generation can consume credits, and your Trigger.dev environment can have separate usage limits. See the [Giky API documentation](https://gikyapi.com/docs/) for the service contract.
