import type { GlobalNoticeOptions } from '../stores/globalNoticeStore';

/**
 * 登录成功后是否弹出全局通知。
 * 置为 null 不弹窗；置为配置对象则登录成功（含改密完成后）会按需弹出一次。
 */
// export const POST_LOGIN_NOTICE: GlobalNoticeOptions | null = null;

// 使用示例（按需开启并修改文案）：
// export const POST_LOGIN_NOTICE: GlobalNoticeOptions | null = {
//   title: '公共通知',
//   content: '这里是通知正文，可多行。\n刷新后仍会再次出现（紧急通知）。',
//   mode: 'urgent',
//   id: 'welcome_urgent',
// };
// 或普通通知（关闭后刷新也不再显示）：
// export const POST_LOGIN_NOTICE: GlobalNoticeOptions | null = {
//   title: '公共通知',
//   content: '此处为普通通知内容，关闭后仅清除缓存会再出现。',
//   mode: 'normal',
//   id: 'welcome_once',
// };

export const POST_LOGIN_NOTICE: GlobalNoticeOptions | null = {
  title: '公告',
  content: 'Hi~ 当前平台处于内测阶段。\n由于近期我们完成了用户系统的全量升级，原有数据已清空。请您重新注册账号后继续使用。后续如有相关改动给您带来不便，敬请谅解。',
  mode: 'normal',
  id: 'delete_test',
};
