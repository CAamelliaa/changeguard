# ChangeGuard — 用户一次性操作清单

本仓库代码与文档已铺齐。下面是**只需你完成**的账号 / 登录 / 部署步骤（按顺序）。不要付费；开发者站点与 Forge 开发用量按官方免费额度即可。

截止：**2026-12-22 12:00pm PST**（北京时间约 **2026-12-23 04:00**）。

## A. 账号与 CLI（约 15–30 分钟）

1. 注册 / 登录 [Devpost](https://codegeist2026.devpost.com/) → **Join Hackathon**。
2. 准备 [Atlassian 账户](https://id.atlassian.com/)（可用现有账号）。
3. 创建免费 Cloud 开发站点（或 `forge install --demo-site`）：  
   https://developer.atlassian.com/cloud/
4. 在站点管理中 **开启 Rovo**（Agent 需要；若组织未开 Rovo，Agent 无法演示）。
5. 本机安装 **Node.js 22 或 24 LTS**。
6. 安装 Forge CLI：`npm install -g @forge/cli@latest` → `forge --version`。
7. 创建 **API token with scopes**（选 Forge）并复制：  
   https://id.atlassian.com/manage-profile/security/api-tokens
8. 运行 `forge login`，输入邮箱与 token（或按 `.env.example` 用环境变量，勿提交真值）。

## B. 注册 App ID 并部署（约 20–40 分钟）

1. 在本目录执行：`npm install`
2. 替换 `manifest.yml` 里占位 `app.id`：推荐 `forge register`（在已有项目上注册），或按官方文档用 CLI 创建后把生成的 ARI 粘贴进来。  
   **不要**把占位 UUID 直接当生产 ID 提交给评委。
3. `forge deploy`（development 环境即可先测）。
4. `forge install` 选 **Jira**，输入站点 URL；或 `forge install --demo-site`。
5. 打开 Jira → Chat → Browse agents → 选 **ChangeGuard**。
6. 在变更类 issue 上试用 conversation starters；验证 comment / checklist（写权限）。

## C. 评委访问与视频

1. 按官方 **Start sharing your app** 生成 **installation link**（CLI 常见为 `forge share` / 文档中的 sharing 流程），保存链接。
2. 录制 **≤ 5 分钟** 演示视频（YouTube **公开**）：  
   - 问题 → Agent 评估 → 相关事件 → 分数/建议 → 可选发评论  
   - 口头点明申报 **Best Agents** 与 **Best MCP**（同一 app 的 `rovo:mcp`）
3. 记下 **App ID**（manifest `app.id`）。

## D. Devpost 提交

1. Enter a Submission：选类别 **Apps for Software Teams**。
2. 勾选 / 填写 bonus：**Best Agents**、**Best app with Atlassian MCP**（材料按表单要求）。
3. 粘贴安装链接、YouTube、仓库、说明（可参考 `docs/SUBMISSION.md`）。
4. **Marketplace** 奖金需上架或提交 listing ticket——可选，时间紧可跳过。

## E. GitHub 公开仓

若尚未有空仓：在 GitHub 用户 **CAamelliaa** 下新建空仓库（例如 `changeguard`），把 URL 发回给 PrizeHunter，即可推送本目录（已 `.gitignore` 掉 `.env`）。

当前执行环境：`gh` 未登录；Cursor GitHub MCP **不能创建** GitHub 仓库，只能在已有仓上协作。
