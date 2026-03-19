/**
 * 开发/更新日志，供设置页「关于」区块展示
 */
export interface ChangelogEntry {
  version: string;
  date: string;
  entries: string[];
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: '0.2.1',
    date: '2026-03-19',
    entries: [
      '优化增强分享功能',
      '修改内容支持保存和回退',
      '优化部分组件效果'
    ],
  },
  {
    version: '0.2.0',
    date: '2026-03-12',
    entries: [
      '新增文档检索功能',
    ],
  },
  {
    version: '0.1.1',
    date: '2026-03-09',
    entries: [
      '用户系统全量升级',
    ],
  },
  {
    version: '0.1.0',
    date: '2026-03-06',
    entries: [
      '内测版本发布',
    ],
  },
];
