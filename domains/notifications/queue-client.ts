import { QueueClient } from "@vercel/queue";

// The one queue client. @vercel/queue's own default client warns when it
// can't find its region, which it reads from VERCEL_REGION: set in a deployed
// function, but not while the app builds, and the build fails on warnings.
// Its region is the function's, as the default's would be; where there is
// none, it is the same iad1 the default falls back to.
const queue = new QueueClient({
  region: process.env.VERCEL_REGION ?? "iad1",
});

export const send: QueueClient["send"] = queue.send.bind(queue);
export const handleCallback: QueueClient["handleCallback"] =
  queue.handleCallback.bind(queue);
