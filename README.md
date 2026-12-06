# Review a Giky media rate ceiling in Trigger.dev

A read-only [Trigger.dev](https://trigger.dev/) task for creative operations. Store a model's unit-price ceiling with a media brief. Before a producer approves the brief, pass that ceiling and the precise pricing scope to the task. It reads the [Giky API](https://gikyapi.com/) public model catalog with no key and returns `within_ceiling` or `hold_for_review`. Route the latter to the existing approval step before anyone submits a media job.

## Run the example

Clone this repository with Node 24 and run `npm ci` then `npm test` for an offline verification of the project configuration and the registered handler. The tests replace the network boundary with synthetic catalog responses.

To try it in an existing Trigger.dev development project, export its `TRIGGER_PROJECT_REF` and use the official CLI:

```sh
export TRIGGER_PROJECT_REF=proj_your_development_project
npx --yes trigger.dev@4.9.3 dev
```

Follow the CLI sign-in prompts for your own project. In its development dashboard, find `giky-rate-ceiling`, open the test-run form, and provide the scope from a current catalog row. The synthetic payload below is for tests. Replace its model and pricing scope with a real catalog row for a development workflow. Those runs read the public catalog only. Trigger.dev runtime usage follows your account limits.

To reuse just the task in another project, copy `src/trigger/rate-ceiling.js` into a configured task directory and keep the pinned SDK and Zod versions.

Example synthetic payload:

```json
{"model":"synthetic-video","operation":"image-to-video","resolution":"720p","duration":5,"unit":"second","when":{"mode":"standard","audio":false},"currency":"USD","maximum":"0.125"}
```

A matching catalog row of `0.125000000000` yields `within_ceiling`; `0.125000000001` yields `hold_for_review`. The decimal comparison is exact. Unknown, duplicate, disabled or differently denominated rates stop the task and require a producer's review. The configured retries are for temporary upstream errors such as throttling and 5xx. All other HTTP rejections stop the run.

The sample checks a published unit rate only. It does not estimate the full bill, make a reservation, launch generation, or download media. Giky generation can consume credits, and your Trigger.dev environment can have separate usage limits. See the [Giky API documentation](https://gikyapi.com/docs/) for the service contract.
