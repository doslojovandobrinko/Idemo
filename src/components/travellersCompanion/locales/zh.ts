/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — 旅人随行手册 · Simplified Chinese Edition (Gate 3B)
 *
 * Natural, clear Simplified Chinese wording (polite "您").
 * Cover inspires; interior teaches clearly without hype or unsupported claims.
 */

import type { CompanionDictionary } from '../companionContent';

const ZH_COMPANION: CompanionDictionary = {
  lang: 'zh',
  title: '旅人随行手册',
  subtitle: '收藏记忆的艺术。',
  coverCta: '打开手册',
  controls: {
    dialogAria: 'IDEMO 旅人随行手册',
    contents: '目录',
    close: '关闭',
    previousPage: '上一页',
    nextPage: '下一页',
    reducedMotionOn: '静览',
    reducedMotionOff: '3D',
    reducedMotionAria: '切换翻页动画',
    coverCounter: '封面',
    pageOf: (pageNum, total) =>
      `${String(pageNum).padStart(2, '0')} / ${String(total).padStart(2, '0')}`,
  },
  labels: {
    contentsTitle: '目录',
    contentsSubtitle: '8 页速览 · 点击跳转章节',
    coverEntry: '封面 · 旅人随行手册',
  },
  moodDemo: {
    replayLabel: '点击按钮预览操作',
    modeHintMove: '选择当前心境。',
    modeHintResize: '调整预算范围。',
    modeHintRotate: '旋转设置可用时间。',
    modeHintApply: '应用您的选择。',
    appliedFeedback: '已应用 — 推荐内容随即更新。',
  },
  personalRequests: {
    plaque: '私人需求',
    title: '向当地人咨询',
    privacyReminder: '请勿在需求正文填写手机号或电子邮箱。',
    actionLabel: '提交私人需求',
    unavailableIntro: '该目的地当前未开启私人需求功能。',
    unavailableSteps: [
      {
        num: '1',
        text: '在探索页打开任意精选体验，查看当地贴士与详情。',
      },
      {
        num: '2',
        text: '如体验卡片提供当地协助，可直接点击咨询按钮。',
      },
      {
        num: '3',
        text: '您此前提交过的需求仍可在行程规划中查看。',
      },
    ],
    unavailableNote: '您随时可以浏览全部精选体验并收藏心仪地点。',
    unavailableActionLabel: '探索精选体验',
    savedRequestsActionLabel: '查看我的需求',
  },
  pages: {
    page_01: {
      id: 'page_01',
      number: '01',
      plaque: '欢迎使用',
      title: '从首页开始',
      steps: [
        { num: '1', text: '左右滑动策展人精选，浏览严选地点。' },
        { num: '2', text: '点击卡片查看当地笔记、距离与实用信息。' },
        { num: '3', text: '关注私享名额，查看当地伙伴发布的空余时段。' },
      ],
      note: '浏览与规划行程均无需注册账号。',
      actionId: 'start_exploring',
      actionLabel: '开始探索',
      screenshot: {
        id: 'tc-zh-01-home',
        src: '/assets/companion/zh/01_home.webp',
        alt: 'IDEMO 首页展示策展人精选卡片与 Mood Orbit 预览。',
        width: 732,
        height: 480,
        callouts: [
          { num: 1, leftPct: 3, topPct: 12, widthPct: 90, heightPct: 86 },
        ],
      },
    },
    page_02: {
      id: 'page_02',
      number: '02',
      plaque: '我的偏好',
      title: '随心调整推荐',
      steps: [
        { num: '1', lead: '拖拽', text: '匹配当前心境。' },
        { num: '2', lead: '放缩', text: '设定预算范围。' },
        { num: '3', lead: '旋转', text: '设定可用时长。' },
      ],
      note: '点击应用选择即可更新推荐。',
      actionId: 'try_mood_orbit',
      actionLabel: '体验 Mood Orbit',
    },
    page_03: {
      id: 'page_03',
      number: '03',
      plaque: '探索发现',
      title: '浏览与筛选',
      steps: [
        { num: '1', text: '选择分类或打开 Mood Orbit 缩小推荐范围。' },
        { num: '2', text: '点击体验查看详情、地图与当地主理人介绍。' },
        { num: '3', text: '点击书签图标收藏喜欢的地点。' },
      ],
      actionId: 'explore_experiences',
      actionLabel: '探索精选体验',
      screenshot: {
        id: 'tc-zh-03-explore',
        src: '/assets/companion/zh/03_explore.webp',
        alt: 'IDEMO 探索页，含搜索栏、筛选按钮与分类卡片。',
        width: 740,
        height: 476,
        callouts: [
          { num: 1, leftPct: 2, topPct: 52, widthPct: 95, heightPct: 28 },
        ],
      },
    },
    page_04: {
      id: 'page_04',
      number: '04',
      plaque: '收藏清单',
      title: '保存心仪备选',
      steps: [
        { num: '1', text: '在任意卡片点击书签图标即可收藏。' },
        { num: '2', text: '打开行程页并切换至“已收藏”标签查看。' },
        { num: '3', text: '收藏清单与每日行程安排相互独立。' },
      ],
      actionId: 'view_saved_places',
      actionLabel: '查看已收藏地点',
      screenshot: {
        id: 'tc-zh-04-saved',
        src: '/assets/companion/zh/04_saved.webp',
        alt: 'IDEMO 行程规划页中的已收藏标签与收藏卡片。',
        width: 740,
        height: 460,
        callouts: [
          { num: 1, leftPct: 82, topPct: 35, widthPct: 14, heightPct: 18 },
          { num: 2, leftPct: 2, topPct: 7, widthPct: 24, heightPct: 16 },
        ],
      },
    },
    page_05: {
      id: 'page_05',
      number: '05',
      plaque: '行程规划',
      title: '安排您的一天',
      steps: [
        { num: '1', text: '在地点详情页将其加入您的行程单。' },
        { num: '2', text: '有几小时空闲？试试下方的“今天做什么”。' },
        { num: '3', text: '计划变化时可随时调整顺序或移除站点。' },
      ],
      actionId: 'open_planner',
      actionLabel: '打开我的行程',
      screenshot: {
        id: 'tc-zh-05-planner',
        src: '/assets/companion/zh/05_planner.webp',
        alt: 'IDEMO 行程页，展示行程单与当日灵感区域。',
        width: 740,
        height: 414,
        callouts: [
          { num: 1, leftPct: 26, topPct: 8, widthPct: 20, heightPct: 19 },
          { num: 2, leftPct: 2, topPct: 84, widthPct: 62, heightPct: 15 },
        ],
      },
    },
    page_06: {
      id: 'page_06',
      number: '06',
      plaque: '私人需求',
      title: '向当地人咨询',
      steps: [
        { num: '1', text: '说明您的想法、同行人数、日期与语言偏好。' },
        { num: '2', text: '将需求发送给经审核的当地合作伙伴。' },
      ],
      note: '请勿在需求正文填写手机号或电子邮箱。',
      actionId: 'make_personal_request',
      actionLabel: '提交私人需求',
    },
    page_07: {
      id: 'page_07',
      number: '07',
      plaque: '我的需求',
      title: '查看方案并确认',
      steps: [
        { num: '1', text: '伙伴回复时，行程标签会出现红点提示。' },
        { num: '2', text: '先阅读方案内容及伙伴护照自我介绍。' },
        { num: '3', text: '接受以双方确认并解锁直接联系方式，或拒绝。' },
      ],
      note: '确认仅用于双方直接沟通，并非在线支付或 IDEMO 预订。',
      actionId: 'view_my_requests',
      actionLabel: '查看我的需求',
      screenshot: {
        id: 'tc-zh-07-requests',
        src: '/assets/companion/zh/07_requests.webp',
        alt: 'IDEMO 伙伴方案卡片，含伙伴护照介绍及确认或拒绝按钮。',
        width: 732,
        height: 614,
        callouts: [
          { num: 2, leftPct: 7, topPct: 25, widthPct: 86, heightPct: 32 },
          { num: 3, leftPct: 7, topPct: 78, widthPct: 60, heightPct: 16 },
        ],
      },
    },
    page_08: {
      id: 'page_08',
      number: '08',
      plaque: '实用工具',
      title: '贴士、Travel Pass 与信号',
      steps: [
        { num: '1', text: '在首页文化简报了解当地风俗与礼仪。' },
        { num: '2', text: '在偏好页用 IDEMO Travel Pass 分享旅行口味。' },
        { num: '3', text: '在偏好页开启弱信号模式以减少流量消耗。' },
      ],
      note: '信号较弱时，此前打开过的页面更便于重新查看。',
      actionId: 'view_useful_tips',
      actionLabel: '查看实用贴士',
      screenshot: {
        id: 'tc-zh-08-tips',
        src: '/assets/companion/zh/08_tips.webp',
        alt: 'IDEMO 首页文化简报区域，含当地故事与礼仪卡片。',
        width: 732,
        height: 464,
        callouts: [
          { num: 1, leftPct: 2, topPct: 4, widthPct: 58, heightPct: 20 },
        ],
      },
    },
  },
};

export default ZH_COMPANION;
