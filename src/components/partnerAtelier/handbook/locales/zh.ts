/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Partner's Handbook — Simplified Chinese (ZH) On-Demand Locale Module (12 Pages)
 */

import type { HandbookDictionary } from '../partnerHandbookContent';

export const HANDBOOK_ZH: HandbookDictionary = {
  lang: 'zh',
  title: '伙伴手册',
  subtitle: '简明图文 12 页指南，助您轻松上手工作坊。',
  openAction: '打开手册',
  atelierLinkHint: '打开图文伙伴手册（共 12 页）',
  coverEditionLabel: '口袋版 · 共 12 页',
  welcome: {
    eyebrow: '01 · 活态旅行画廊',
    title: '欢迎加入 IDEMO',
    philosophyLine1: '我们的访客珍藏人生中难忘的瞬间。',
    philosophyLine2: '我们的伙伴与合作者是赋予这些瞬间生命的匠人。',
    philosophyLine3: 'IDEMO 是连接双方的策展人。',
    note: '首次进入：输入社区 PIN 解锁伙伴入口，选择“成为 IDEMO 伙伴”并设置个人代码与 4 位 PIN（无需用户名），完成 4 步伙伴通行证并提交审核；之后使用个人代码与 PIN 登录“我的工作坊”（协助邮箱：office@idemo.group）。十二页简明指南，涵盖通行证、优惠发布、公开需求板与直客预订（0% 佣金）。',
    beginAction: '开始阅读 →',
    contentsAction: '全部 12 页',
  },
  pages: [
    {
      pageId: 'page_02',
      number: '02',
      eyebrow: '02 · 伙伴通行证',
      title: '完善您的伙伴通行证',
      screenshot: {
        id: '02-passport-overview',
        src: '/assets/handbook/zh/02-passport-overview.webp',
        alt: '资料与通行证总览，展示四项必填模块',
        width: 360,
        height: 259,
        callouts: [
          { num: 1, leftPct: 1.67, topPct: 3.17, widthPct: 96.67, heightPct: 23.41 },
          { num: 2, leftPct: 1.67, topPct: 73.41, widthPct: 96.67, heightPct: 23.41 },
        ],
      },
      steps: [
        '选择“成为 IDEMO 伙伴”，设置您的个人代码与 4 位 PIN（无需用户名）。',
        '依次完成伙伴通行证 4 个步骤：联系资料、服务与区域、简介照片与检查。',
        '提交审核后，可在“我的工作坊”随时查看状态。',
      ],
      outcome: '之后请使用个人代码与 PIN 登录“我的工作坊”。',
    },
    {
      pageId: 'page_03',
      number: '03',
      eyebrow: '03 · 个人简介与资质',
      title: '照片、简介与资质证明',
      screenshot: {
        id: '03-intro-photo',
        src: '/assets/handbook/zh/03-intro-photo.webp',
        alt: '简介与照片编辑页面，含 200 词计数与照片上传按钮',
        width: 356,
        height: 370,
        callouts: [
          { num: 1, leftPct: 1.12, topPct: 8.12, widthPct: 97.75, heightPct: 43.24 },
          { num: 2, leftPct: 23.6, topPct: 83.59, widthPct: 25.28, heightPct: 11.89 },
        ],
      },
      steps: [
        '撰写个人简介（最多 200 词），切勿加入联系方式。',
        '上传清晰头像照（不超过 5 MB），并保持勾选展示授权。',
        '在“联系方式与执照”中填写电话、邮箱和导游执照号。',
      ],
      warning: '切勿在公开简介中填写电话、邮箱或外部链接。',
    },
    {
      pageId: 'page_04',
      number: '04',
      eyebrow: '04 · 服务范围',
      title: '语言、交通与服务区域',
      screenshot: {
        id: '04-transport-area',
        src: '/assets/handbook/zh/04-transport-area.webp',
        alt: '服务语言勾选列表及保存更改按钮',
        width: 356,
        height: 350,
        callouts: [
          { num: 1, leftPct: 1.12, topPct: 80.69, widthPct: 97.75, heightPct: 14.86 },
        ],
      },
      steps: [
        '勾选您可服务的语言、最短提前预约时间及车辆接待人数。',
        '选择覆盖全境或指定区域，然后点击“保存更改”。',
      ],
      outcome: '系统仅将匹配您区域与语言的访客咨询推送给您。',
    },
    {
      pageId: 'page_05',
      number: '05',
      eyebrow: '05 · 优先匹配',
      title: '选择专长与优先席位',
      screenshot: {
        id: '05-expertise-priorities',
        src: '/assets/handbook/zh/05-expertise-priorities.webp',
        alt: '第一、二、三优先名额（各限 4 席）与搜索栏',
        width: 356,
        height: 245,
        callouts: [
          { num: 1, leftPct: 7.02, topPct: 18.94, widthPct: 85.96, heightPct: 22.96 },
          { num: 2, leftPct: 7.02, topPct: 72.92, widthPct: 85.96, heightPct: 19.59 },
        ],
      },
      steps: [
        '查看第一、第二、第三优先配额（每档最多 4 个，共 12 个）。',
        '搜索现有推荐项目，预订您最擅长的体验席位。',
      ],
      outcome: '第一优先伙伴第一时间收到咨询；若无人响应，将顺延至第二、第三优先。',
    },
    {
      pageId: 'page_06',
      number: '06',
      eyebrow: '06 · 编辑审核',
      title: '提交通行证等待审核',
      screenshot: {
        id: '06-submit-approval',
        src: '/assets/handbook/zh/06-submit-approval.webp',
        alt: '保存草稿与提交审核按钮',
        width: 368,
        height: 150,
        callouts: [
          { num: 1, leftPct: 2.72, topPct: 14.69, widthPct: 94.57, heightPct: 33.33 },
          { num: 2, leftPct: 2.72, topPct: 54.69, widthPct: 94.57, heightPct: 32 },
        ],
      },
      steps: [
        '点击“保存草稿”可暂存修改，不会立即公开。',
        '点击“提交审核”，交由 IDEMO 编辑团队核验您的通行证。',
      ],
      outcome: '按钮变绿即表示已提交。如需修改，请查看编辑备注并重新提交。',
    },
    {
      pageId: 'page_07',
      number: '07',
      eyebrow: '07 · 您的创意',
      title: '推荐您自己的体验与路线',
      screenshot: {
        id: '07-propose-experience',
        src: '/assets/handbook/zh/07-propose-experience.webp',
        alt: '新推荐表单：选项 A 新地点与选项 B 一日行程套餐',
        width: 356,
        height: 290,
        callouts: [
          { num: 1, leftPct: 8.43, topPct: 5.48, widthPct: 40.45, heightPct: 19.48 },
          { num: 2, leftPct: 51.12, topPct: 5.48, widthPct: 40.45, heightPct: 19.48 },
        ],
      },
      steps: [
        '选择“选项 A：新地点”或“选项 B：一日行程套餐”。',
        '填写标题、类别、地点与真实细节，完成后提交。',
      ],
      outcome: '通过审核后，访客针对您套餐的咨询将直接发送给您。',
    },
    {
      pageId: 'page_08',
      number: '08',
      eyebrow: '08 · 私享名额',
      title: '发布优惠与私享名额',
      screenshot: {
        id: '08-private-openings',
        src: '/assets/handbook/zh/08-private-openings.webp',
        alt: '我的工作坊中的私享名额模块，含发布与管理按钮',
        width: 356,
        height: 273,
        callouts: [
          { num: 1, leftPct: 55.06, topPct: 10.58, widthPct: 21.07, heightPct: 16.12 },
        ],
      },
      steps: [
        '获授权伙伴可在“私享名额”中点击“+ 发布”，发布临期空位。',
        '最多同时保持 2 条在线名额；点击“管理”可调整名额或撤回。',
      ],
      outcome: '立即向访客展示，IDEMO 不收取任何佣金。',
    },
    {
      pageId: 'page_09',
      number: '09',
      eyebrow: '09 · 公开需求板',
      title: '了解公开访客需求板',
      screenshot: {
        id: '09-open-requests',
        src: '/assets/handbook/zh/09-open-requests.webp',
        alt: '公开访客需求卡片，显示日期、人数、预算与准备方案按钮',
        width: 356,
        height: 363,
        callouts: [
          { num: 1, leftPct: 7.02, topPct: 70.98, widthPct: 85.96, heightPct: 13.22 },
        ],
      },
      steps: [
        '查看访客日期、人数、语言、预算及剩余名额（每单限 3 份方案）。',
        '确认您能保质承接时，点击“准备方案”。',
      ],
      outcome: '系统将打开方案表单，并自动附带您已获批的伙伴通行证。',
    },
    {
      pageId: 'page_10',
      number: '10',
      eyebrow: '10 · 发送方案',
      title: '准备并提交您的方案',
      screenshot: {
        id: '10-prepare-proposal',
        src: '/assets/handbook/zh/10-prepare-proposal.webp',
        alt: '准备方案面板，含提议备选方案按钮与发送方案按钮',
        width: 388,
        height: 885,
        callouts: [
          { num: 1, leftPct: 51.03, topPct: 47.13, widthPct: 43.56, heightPct: 4.97 },
          { num: 2, leftPct: 5.41, topPct: 92.77, widthPct: 89.18, heightPct: 5.42 },
        ],
      },
      steps: [
        '保持“按要求接受”，或切换为“提议备选方案”建议其他日期。',
        '写明服务内容与参考价格（不含联系方式），点击“发送方案”。',
      ],
      warning: '填写电话、邮箱、链接或 WhatsApp/Viber 将自动阻止提交。',
    },
    {
      pageId: 'page_11',
      number: '11',
      eyebrow: '11 · 直连确认',
      title: '访客确认与直接联系',
      screenshot: {
        id: '11-visitor-confirmation',
        src: '/assets/handbook/zh/11-visitor-confirmation.webp',
        alt: '访客确认卡片及酒红色确认回执按钮',
        width: 356,
        height: 334,
        callouts: [
          { num: 1, leftPct: 7.02, topPct: 78.07, widthPct: 85.96, heightPct: 14.37 },
        ],
      },
      steps: [
        '方案发出后并非最终预订，需等待访客选定您的方案。',
        '在已确认卡片上点击“确认回执”，即可解锁访客直接联系方式。',
      ],
      outcome: '与访客直接敲定汇合与付款——100% 归您所有，0% 佣金。',
    },
  ],
  dosAndDonts: {
    pageId: 'page_12',
    number: '12',
    eyebrow: '12 · 要点速查',
    title: '核心须知与禁忌',
    doHeading: '建议做法',
    dos: [
      '填完所有必填项后，及时将通行证提交审核。',
      '收到指派咨询后，尽量在 30 分钟内回复。',
      '清晰写明包含项目及总价或人均价格。',
      '在访客确认卡片上点击“确认回执”以解锁联系方式。',
    ],
    dontHeading: '请勿操作',
    donts: [
      '切勿在简介或方案中填写电话、邮箱、链接或 WhatsApp。',
      '切勿将草稿或已发送方案视作已发布或已预订。',
      '简介不超过 200 词，优先席位不超过 12 个。',
    ],
    footerNote: '所有商务条款与款项均由您与访客直接商定并结算。',
  },
  contents: [
    { pageId: 'page_01', number: '01', title: '欢迎加入 IDEMO' },
    { pageId: 'page_02', number: '02', title: '完善您的伙伴通行证' },
    { pageId: 'page_03', number: '03', title: '照片、简介与资质证明' },
    { pageId: 'page_04', number: '04', title: '语言、交通与服务区域' },
    { pageId: 'page_05', number: '05', title: '选择专长与优先席位' },
    { pageId: 'page_06', number: '06', title: '提交通行证等待审核' },
    { pageId: 'page_07', number: '07', title: '推荐您自己的体验与路线' },
    { pageId: 'page_08', number: '08', title: '发布优惠与私享名额' },
    { pageId: 'page_09', number: '09', title: '了解公开访客需求板' },
    { pageId: 'page_10', number: '10', title: '准备并提交您的方案' },
    { pageId: 'page_11', number: '11', title: '访客确认与直接联系' },
    { pageId: 'page_12', number: '12', title: '核心须知与禁忌' },
  ],
  labels: {
    outcomePrefix: '预期结果',
    warningPrefix: '重要提示',
    contentsTitle: '手册目录',
    contentsSubtitle: '直接跳转至 12 页中的任意一页。',
  },
  controls: {
    contents: '目录',
    close: '关闭',
    previousPage: '上一页',
    nextPage: '下一页',
    reducedMotionOn: '简洁',
    reducedMotionOff: '3D',
    reducedMotionAria: '切换减少动效阅读模式',
    pageOf: (current, total) => `${String(current).padStart(2, '0')} / ${String(total).padStart(2, '0')}`,
    openBookAria: '打开伙伴手册',
    dialogAria: '伙伴手册',
  },
};

export default HANDBOOK_ZH;
