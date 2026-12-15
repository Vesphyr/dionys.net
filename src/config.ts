import type {
  MusicPlayerConfig,
  NavBarConfig,
  ProfileConfig,
  SidebarLayoutConfig,
  SiteConfig,
} from "./types/config";
import { LinkPreset } from "./types/config";

const SITE_LANG = "zh_CN";
const SITE_TIMEZONE = 8;

export const siteConfig: SiteConfig = {
  title: "Dionys",
  subtitle:
    "Dionys 的个人博客：交易笔记、旅途随记、摄影光影，以及一些单纯因为喜欢而写下的东西。",
  siteURL: "https://dionys.net/",
  siteStartDate: "2026-03-04",
  keywords: ["交易", "资产拆解", "博客", "游记", "摄影", "随笔", "Astro"],
  timeZone: SITE_TIMEZONE,
  lang: SITE_LANG,

  themeColor: {
    /* 骨螺紫 h335：传统推罗紫的紫红侧，比原 325（粉紫）更有史料依据 */
    hue: 335,
    fixed: false,
  },

  navbarTitle: {
    mode: "text-icon",
    text: "Dionys",
    icon: "",
    logo: "",
  },

  toc: {
    depth: 3,
  },

  showCoverInContent: true,
  favicon: [],
};

export const navBarConfig: NavBarConfig = {
  links: [
    LinkPreset.Home,
    LinkPreset.Archive,
    {
      name: "相册",
      url: "/albums/",
      icon: "material-symbols:photo-library",
    },
    {
      name: "关于",
      url: "/about/",
      // 与首页/归档/相册保持同一套实心图标（此前是 person-outline，
      // 四个并排时只有它是描边，笔画重量差一半）
      icon: "material-symbols:person",
    },
  ],
};

export const profileConfig: ProfileConfig = {
  avatar: "assets/images/avatar.webp",
  name: "Dionys",
  bio: "行路难！行路难！多歧路，今安在？\n长风破浪会有时，直挂云帆济沧海。",
  links: [
    {
      name: "Bilibili",
      icon: "fa7-brands:bilibili",
      url: "https://space.bilibili.com/432268688",
    },
    {
      name: "知乎",
      icon: "simple-icons:zhihu",
      url: "https://www.zhihu.com/people/80-57-6-25",
    },
    {
      name: "QQ空间",
      icon: "fa7-brands:qq",
      // 指向该 QQ 号（1986659730）的 QQ 空间主页
      url: "https://user.qzone.qq.com/1986659730",
    },
    {
      name: "Steam",
      icon: "simple-icons:steam",
      url: "https://steamcommunity.com/id/dionysnet/",
    },
  ],
};

export const musicPlayerConfig: MusicPlayerConfig = {
  enable: true,
  playlistEndpoint: "/api/music/playlist",
};

export const sidebarLayoutConfig: SidebarLayoutConfig = {
  properties: [
    {
      type: "profile",
      position: "sticky",
      class: "onload-animation",
      animationDelay: 0,
    },
    {
      type: "categories",
      position: "sticky",
      responsive: {
        collapseThreshold: 5,
      },
    },
    {
      type: "card-toc",
      position: "sticky",
      class: "onload-animation",
      animationDelay: 300,
    },
    {
      type: "site-stats",
      position: "sticky",
      class: "onload-animation",
      animationDelay: 200,
    },
  ],

  components: {
    left: ["profile", "site-stats", "categories", "card-toc"],
    drawer: ["profile", "site-stats", "categories"],
  },

  defaultAnimation: {
    enable: true,
    baseDelay: 0,
    increment: 50,
  },

  responsive: {
    breakpoints: {
      mobile: 1024,
      tablet: 1280,
      desktop: 1280,
    },
  },
};
