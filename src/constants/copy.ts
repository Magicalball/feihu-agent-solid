// 界面文案常量（提示、免责声明、Toast 等）

/**
 * 从文案数组中随机取一条，供多选一的可配置提示使用。
 * @param options 文案常量数组（如 ['文案A', '文案B', ...]）
 * @returns 随机一条文案
 */
export function pickRandomCopy<T extends string>(options: readonly T[]): T {
  if (options.length === 0) return '' as T;
  return options[Math.floor(Math.random() * options.length)];
}

/** 助手消息 / AI 生成内容的引用提示，用于统一展示「该内容由人工智能生成」类免责说明 */
export const AI_CONTENT_DISCLAIMER =
  '该内容由人工智能生成，可能不准确，请核查重要信息。';

/** 占位动画字符（循环），用于「正在处理任务」时的字符动画 */
export const PLACEHOLDER_ANIMATION_CHARS = [
  '❀', '❁', '❂', '❃', '❄', '❅', '❆', '❇', '❈', '✦', '✧', '✱', '✲', '✳', '✴', '✵', '✶', '✷', '✸', '✹', '✺', '✻', '✼', '✽', '✾', '✿', '❀',
];

/** 占位文案前缀，与 chatStore.STREAMING_PLACEHOLDER_TEXT 展示用前缀一致 */
export const PLACEHOLDER_PREFIX = '请稍等，正在处理任务';

// ---------- 多处重复使用的文案 ----------

/** 新建会话成功提示（sessionStore 登录/游客分支共用） */
export const TOAST_NEW_SESSION_CREATED = '新会话已创建';

/** 文件上传成功提示（FileUploadMenu 多处共用） */
export const TOAST_FILE_UPLOAD_SUCCESS = '文件上传成功';

/** 用户菜单无障碍标签（SessionSidebar 头像按钮与弹窗共用） */
export const ARIA_USER_MENU = '用户菜单';

/** 侧边栏会话项：有进行中任务时的状态文案 */
export const SESSION_TASK_ONGOING = '生成中';
/** 侧边栏会话项：无进行中任务时的状态文案 */
export const SESSION_NO_ONGOING_TASK = '无任务';

// ---------- Toast 提示文案 ----------

export const TOAST_SESSION_INIT_FAILED = '初始化会话失败';
export const TOAST_SESSION_NAME_UPDATED = '会话名称修改成功';
/** 设置页账户：显示名称修改成功 */
export const TOAST_PROFILE_NAME_UPDATED = '显示名称已更新';
export const TOAST_SESSION_DELETED = '会话删除成功';
export const TOAST_EXPAND_SIDEBAR_TO_RENAME = '请先展开侧边栏再重命名会话';
export const TOAST_SESSION_NAME_EMPTY = '会话名称不能为空';
export const TOAST_GUEST_ONE_SESSION = '想体验更多？快登录试试~';

/** 彩蛋start「当前已是该会话」常规提示可选文案 */
const TOAST_ALREADY_CURRENT_SESSION_OPTIONS = [
  '已经在这里了~',
  '当前就是这里哦',
  '亲，你已经在这里了哦',
  '就在这里呢',
  '就是这里没错啦',
] as const;
const TOAST_ALREADY_CURRENT_SESSION_EGG_OPTIONS = [
  '你是故意的吧？',
  '不要再点了>-<',
  '请不要这样啦',
  '嘿！',
] as const;
export const TOAST_ALREADY_CURRENT_SESSION_EGG_FINAL = '哼！';
const ALREADY_CURRENT_EGG_THRESHOLD = 15;
const ALREADY_CURRENT_EGG_FINAL_THRESHOLD = 30;
export const getToastAlreadyCurrentSession = (clickCount: number): string => {
  if (clickCount > ALREADY_CURRENT_EGG_FINAL_THRESHOLD) return TOAST_ALREADY_CURRENT_SESSION_EGG_FINAL;
  if (clickCount > ALREADY_CURRENT_EGG_THRESHOLD) return pickRandomCopy(TOAST_ALREADY_CURRENT_SESSION_EGG_OPTIONS);
  return pickRandomCopy(TOAST_ALREADY_CURRENT_SESSION_OPTIONS);
};
/**彩蛋end **/

export const TOAST_GUEST_NO_DELETE_LAST = '这是最后一个啦，不能再删了哦~';
export const TOAST_SETTINGS_WIP = '该功能正在施工ing';
export const TOAST_COPY_SUCCESS = '复制成功';
export const TOAST_COPY_FAILED = '复制失败';
export const TOAST_SHARE_LOGIN_REQUIRED = '请先登录后再分享会话';
export const TOAST_SHARE_NO_SESSION = '当前会话不可分享';
export const TOAST_SHARE_LINK_COPIED = '分享链接已复制';
export const TOAST_SHARE_REVOKED = '已删除旧分享链接';
export const TOAST_SHARE_CREATE_FAILED = '创建分享链接失败';
export const TOAST_SHARE_UPDATE_FAILED = '更新分享链接失败';
export const TOAST_SHARE_NOT_FOUND = '未找到当前会话对应的分享链接';
/** 清空会话二次确认 */
export const CONFIRM_CLEAR_SESSION = '确定清空当前会话的聊天记录吗？已分享的链接不受影响。';
export const TOAST_SESSION_CLEARED = '当前会话已清空';
export const TOAST_SEND_FAILED = '发送失败';
export const TOAST_CANCELLED = '已取消';
export const TOAST_ADMIN_FORBIDDEN = '无权限访问管理后台';
/** 401 登录状态失效（未登录或 token 过期）时提示 */
export const TOAST_LOGIN_EXPIRED = '登录已失效，请重新登录';
/** 用户暂停后，占位气泡替换为的文案 */
export const STREAMING_CANCELLED_TEXT = '生成已取消';
/** 因跳转页面（如管理后台）导致中断时，占位气泡替换为的文案 */
export const TASK_CANCELLED_BY_NAVIGATION = '任务已取消';
export const TOAST_CONFIG_NO_TEXT_VAR = '配置加载错误：未找到文本输入变量配置';
export const TOAST_CONFIG_NO_FILE_VAR = '配置加载错误：未找到文件变量配置，无法上传文件';
/** 输入达到最大字数时的 Toast 文案（参数为字数上限） */
export const TOAST_INPUT_MAX_LENGTH = (n: number): string => `输入已达到最大字数限制（${n}字）`;
export const TOAST_VALID_URL_REQUIRED = '请输入有效的 URL';
export const TOAST_URL_FORMAT_INVALID = 'URL 格式不正确';
export const TOAST_FILE_TYPE_DOCS_ONLY = '仅支持上传文档类型文件，不支持图片类型';
export const TOAST_PASSWORD_CHANGED = '密码修改成功';
