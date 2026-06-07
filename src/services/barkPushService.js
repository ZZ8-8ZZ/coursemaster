const BARK_PUSH_ENDPOINT = 'https://api.day.app/push';

export async function sendBarkNotification({
  barkKey,
  title,
  subtitle,
  body,
  url,
  icon,
  group = 'Coursepush',
  sound = 'typewriters',
  level = 'timeSensitive',
}) {
  if (!barkKey) {
    throw new Error('缺少 Bark Key，无法发送推送');
  }
  const payload = {
    device_key: barkKey,
    title: title || '课程提醒',
    body: body || '课程即将开始',
    group,
    sound,
    level,
  };
  if (subtitle) {
    payload.subtitle = subtitle;
  }
  if (icon) {
    payload.icon = icon;
  }
  if (url) {
    payload.url = url;
  }
  const response = await fetch(BARK_PUSH_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  let data = null;
  try {
    data = await response.json();
  } catch (error) {
    // ignore parse error, will throw below
  }
  if (!response.ok || data?.code !== 200) {
    const message = data?.message || 'Bark 推送失败，请稍后再试';
    throw new Error(message);
  }
  return data;
}
