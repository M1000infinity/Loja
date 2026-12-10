import * as webpush from "web-push";

export function pushConfiguration() {
  const publicKey = process.env.PUSH_VAPID_PUBLIC_KEY?.trim() ?? "";
  const privateKey = process.env.PUSH_VAPID_PRIVATE_KEY?.trim() ?? "";
  const subject = process.env.PUSH_VAPID_SUBJECT?.trim() ?? "";
  return { publicKey, privateKey, subject, ready: !!publicKey && !!privateKey && subject.startsWith("mailto:") };
}

export function configureWebPush() {
  const config = pushConfiguration();
  if (!config.ready) throw new Error("Configure PUSH_VAPID_PUBLIC_KEY, PUSH_VAPID_PRIVATE_KEY e PUSH_VAPID_SUBJECT para usar notificações push.");
  webpush.setVapidDetails(config.subject, config.publicKey, config.privateKey);
  return webpush;
}
