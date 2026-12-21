import type { FC } from 'react'
import Icon from '../ui/icons'
import type { IconName } from '../ui/icons'

/**
 * 图标名 → 自研图标。
 * 键名沿用历史上 antd 的图标名（例如 HomeOutlined），所以扩展里已保存的
 * 分类图标不需要做数据迁移；渲染层已经全部换成 src/ui/icons 的线性图标。
 */
const NAME_MAP: Record<string, IconName> = {
  AccountBookOutlined: 'ledger',
  ApiOutlined: 'api',
  AppstoreOutlined: 'apps',
  AudioOutlined: 'audio',
  BgColorsOutlined: 'palette',
  BankOutlined: 'bank',
  BookOutlined: 'book',
  CalendarOutlined: 'calendar',
  CameraOutlined: 'camera',
  CarOutlined: 'car',
  ClockCircleOutlined: 'clock',
  CloudDownloadOutlined: 'cloud-down',
  CloudOutlined: 'cloud',
  CloudUploadOutlined: 'cloud-up',
  CodeOutlined: 'code',
  CodeSandboxOutlined: 'box',
  CodepenOutlined: 'code',
  CoffeeOutlined: 'coffee',
  CommentOutlined: 'comment',
  CompassOutlined: 'compass',
  CustomerServiceOutlined: 'headset',
  DatabaseOutlined: 'database',
  DesktopOutlined: 'desktop',
  DollarOutlined: 'dollar',
  DownloadOutlined: 'download',
  EditOutlined: 'edit',
  EnvironmentOutlined: 'map',
  ExperimentOutlined: 'flask',
  FileTextOutlined: 'file',
  FireOutlined: 'flame',
  FolderOutlined: 'folder',
  FormOutlined: 'form',
  GiftOutlined: 'gift',
  GlobalOutlined: 'globe',
  HeartOutlined: 'heart',
  HighlightOutlined: 'highlight',
  HomeOutlined: 'home',
  LaptopOutlined: 'laptop',
  LinkOutlined: 'link',
  MailOutlined: 'mail',
  MedicineBoxOutlined: 'medicine',
  MessageOutlined: 'message',
  PictureOutlined: 'picture',
  PlayCircleOutlined: 'play',
  PlaySquareOutlined: 'video',
  ReadOutlined: 'read',
  RocketOutlined: 'rocket',
  SafetyOutlined: 'shield',
  SettingOutlined: 'gear',
  ShoppingCartOutlined: 'cart',
  ShoppingOutlined: 'bag',
  SmileOutlined: 'smile',
  SolutionOutlined: 'badge',
  StarOutlined: 'star',
  TeamOutlined: 'team',
  ThunderboltOutlined: 'bolt',
  ToolOutlined: 'tool',
  TrophyOutlined: 'trophy',
  UploadOutlined: 'upload',
  UserAddOutlined: 'user-plus',
  UserOutlined: 'user',
  VideoCameraOutlined: 'video',
}

type IconComponent = FC<{ size?: number; className?: string }>

const makeIcon = (name: IconName): IconComponent => {
  const Bound: IconComponent = ({ size, className }) => <Icon name={name} size={size} className={className} />
  Bound.displayName = `Icon(${name})`
  return Bound
}

/** 只包含实际用到的图标（静态映射，可被 tree-shaking） */
export const iconMap: Record<string, IconComponent> = Object.fromEntries(
  Object.entries(NAME_MAP).map(([key, name]) => [key, makeIcon(name)]),
)

export const iconList = Object.keys(iconMap).map(name => ({
  name,
  component: iconMap[name],
}))

export const renderIcon = (iconName: string) => {
  const IconComponent = iconMap[iconName] ?? iconMap.AppstoreOutlined
  return <IconComponent />
}

const matchingRules: Array<[string, string]> = [
  ['首页', 'HomeOutlined'],
  ['主页', 'HomeOutlined'],
  ['软件', 'AppstoreOutlined'],
  ['工具', 'ToolOutlined'],
  ['娱乐', 'PlayCircleOutlined'],
  ['音乐', 'CustomerServiceOutlined'],
  ['视频', 'PlaySquareOutlined'],
  ['影视', 'VideoCameraOutlined'],
  ['游戏', 'ThunderboltOutlined'],
  ['学习', 'BookOutlined'],
  ['教育', 'ReadOutlined'],
  ['文档', 'FileTextOutlined'],
  ['新闻', 'FileTextOutlined'],
  ['社交', 'TeamOutlined'],
  ['购物', 'ShoppingOutlined'],
  ['商城', 'ShoppingCartOutlined'],
  ['生活', 'HeartOutlined'],
  ['美食', 'CoffeeOutlined'],
  ['旅游', 'CompassOutlined'],
  ['天气', 'CloudOutlined'],
  ['地图', 'EnvironmentOutlined'],
  ['导航', 'CompassOutlined'],
  ['设置', 'SettingOutlined'],
  ['系统', 'DesktopOutlined'],
  ['下载', 'DownloadOutlined'],
  ['上传', 'UploadOutlined'],
  ['云盘', 'CloudUploadOutlined'],
  ['网盘', 'CloudDownloadOutlined'],
  ['邮箱', 'MailOutlined'],
  ['通讯', 'MessageOutlined'],
  ['聊天', 'MessageOutlined'],
  ['论坛', 'CommentOutlined'],
  ['博客', 'EditOutlined'],
  ['笔记', 'FormOutlined'],
  ['文章', 'FileTextOutlined'],
  ['图片', 'PictureOutlined'],
  ['相册', 'CameraOutlined'],
  ['摄影', 'CameraOutlined'],
  ['设计', 'HighlightOutlined'],
  ['艺术', 'BgColorsOutlined'],
  ['音频', 'AudioOutlined'],
  ['电影', 'PlayCircleOutlined'],
  ['电视', 'PlaySquareOutlined'],
  ['动漫', 'GiftOutlined'],
  ['漫画', 'ReadOutlined'],
  ['小说', 'ReadOutlined'],
  ['阅读', 'BookOutlined'],
  ['资讯', 'FileTextOutlined'],
  ['体育', 'TrophyOutlined'],
  ['运动', 'ThunderboltOutlined'],
  ['健康', 'HeartOutlined'],
  ['医疗', 'MedicineBoxOutlined'],
  ['银行', 'BankOutlined'],
  ['金融', 'DollarOutlined'],
  ['财务', 'AccountBookOutlined'],
  ['办公', 'LaptopOutlined'],
  ['企业', 'TeamOutlined'],
  ['公司', 'BankOutlined'],
  ['招聘', 'UserAddOutlined'],
  ['求职', 'UserOutlined'],
  ['简历', 'SolutionOutlined'],
  ['编程', 'CodeOutlined'],
  ['开发', 'CodeSandboxOutlined'],
  ['代码', 'CodepenOutlined'],
  ['服务', 'CustomerServiceOutlined'],
  ['其他', 'AppstoreOutlined'],
]

export const getMatchingIcon = (name: string): string => {
  const direct = matchingRules.find(([keyword]) => keyword === name)
  if (direct) return direct[1]
  const partial = matchingRules.find(([keyword]) => name.includes(keyword))
  return partial ? partial[1] : 'AppstoreOutlined'
}
