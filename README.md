# 🧠 EDA Mate (v0.2 Alpha)

> **Your Local AI Workbench for Eval, Decision & Analysis.**
> (专为 AI 产品经理打造的本地化评估与决策工作台)

在数据科学领域，EDA 代表 Exploratory Data Analysis (探索性数据分析)。
在 AIGC 产品时代，我们赋予它新的定义：**Eval (评测)**、**Decision (决策)**、**Analysis (分析)**。

---

## 📖 简介 (Introduction)

**EDA Mate** 是一款基于 Electron 构建的高性能本地化生产力工具，专为 AI 产品经理 (AI PM) 设计。

在 AI 产品落地的“最后一公里”，PM 往往面临着大量非结构化的工作：成百上千的 Bad Case 清洗、Prompt 的反复调试验证、竞品素材的混乱管理。EDA Mate 旨在替代繁琐的“浏览器+Excel+文件夹”工具链，为您提供一个隐私安全、即开即用、深度集成 AI 能力的一站式工作台。

**不做“炼丹师”的苦力，要做“决策者”的大脑。**

---

## ✨ 核心功能 (Core Features)

### 🧪 1. Case Workbench (样本清洗站)
> 原 Dataset Factory
将 Bad Case 管理从“体力活”升级为“分析工作”。

*   **🔍 自动归因 (Auto Analysis)**: 调用 Vision 模型（Qwen-VL 等）自动识别画面缺陷，生成特征标签（Tag），辅助归因分析。
*   **✂️ 特征聚焦 (Focus Crop)**: 智能识别主体并自动裁剪，剔除背景噪音，生成高质量的测试用例或验收报告。
*   **📦 批量处理**: 支持拖拽文件夹，一键清洗数百张测试样本，快速构建 Golden Set（金标准数据集）。

### ⚡️ Eval Lab (评测实验室 / 竞技场)
> 原 Chat / Arena
在本地极速验证想法，拒绝反复切换浏览器标签页。

*   **🏟️ 多模型竞技场**: 支持 DeepSeek-V3 / Qwen2.5 等多模型并发流式对话，实时对比回复质量。
*   **📊 实时成本监控**: 仪表盘实时显示 Token 消耗、TTFT (首字延迟) 及预估费用，成本一目了然。
*   **🔄 Prompt Normalizer**: 利用内置模型将中文需求自动转化为标准英文 Prompt，消除语言隔阂。
*   **👁️ 多模态支持**: 支持截图提问，快速解析竞品 UI 交互或分析视觉 Bug。

### 📂 Asset Library (竞品素材库)
> 原 Gallery / Search
再也不用担心“那张截图存哪了”。

*   **🔍 Spotlight 搜索**: 按 `Alt+Space` 唤醒全局搜索框，基于 Rust `fd` 引擎实现毫秒级本地文件定位。
*   **🧠 语义检索**: (Roadmap) 直接描述画面（如“黑色背景的代码编辑器”），定位本地素材。
*   **🔒 隐私优先**: 所有索引与素材均存储于本地，从根本上保障数据安全。

---

## 📘 操作手册 (User Guide)

### 1. ⚙️ 初始化配置 (Setup)
首次启动应用后，请先进行 AI 模型配置：
1.  点击左下角的 **设置 (Settings)** 图标。
2.  在 **AI Models** 面板中，选择您的 Provider (推荐 SiliconFlow)。
3.  输入您的 **API Key**。
4.  点击 **Test Connection**，确认为绿色状态即配置成功。
5.  （可选）在 **System** 中切换语言或主题。

### 2. 🏟️ 使用模型竞技场 (Arena)
1.  从侧边栏进入 **Arena** 页面。
2.  点击 **+** 号卡片或右上角添加按钮，选择要对比的模型（如 DeepSeek-V3 vs Qwen-Max）。
3.  在底部输入框输入 Prompt，或粘贴图片。
4.  点击发送，观察多个模型的实时生成速度与质量。
5.  顶部仪表盘会显示本次对话的 Token 消耗与预估费用。

### 3. 🖼️ 数据集清洗 (Dataset Factory)
1.  进入 **Dataset** 页面。
2.  将包含图片的文件夹拖入应用，或点击选择文件夹。
3.  **Step 1 裁剪**:
    *   应用会自动加载图片。
    *   调整裁剪框以聚焦主体。
    *   点击 **Batch Process** 自动裁剪并生成新副本。
4.  **Step 2 标注**:
    *   进入 Review 阶段。
    *   使用 AI 自动打标或手动输入 Danbooru 风格标签。
    *   保存标签文件 (.txt)。

### 4. 🔍 全局搜索 (Spotlight)
*   在应用任意界面（或后台运行时），按下快捷键 `Alt + Space`。
*   输入文件名或关键词，快速定位本地资源。
*   按 `Esc` 关闭搜索框。

---

## 🛠️ 技术栈 (Tech Stack)

*   **Core**: Electron + React + TypeScript
*   **AI Inference**: SiliconFlow API (DeepSeek-V3, Qwen2.5, Qwen-VL)
*   **Local Search**: fd (Fast Directory Traversal) + everything (Windows)
*   **State Management**: Zustand + Electron-Store
*   **UI Framework**: Tailwind CSS + Shadcn/UI (Concepts)

---

## 🚀 快速开始 (Getting Started)

### 📥 用户安装 (Installation)
目前提供 Windows 版本 (v0.2 Alpha)。
请前往 [Releases](https://github.com/Anonymity588/EDA/releases) 下载最新的安装包 `EDA-Mate-Setup-0.2.0.exe`。

### 💻 本地开发 (Development)
如果您是开发者，想要参与贡献或进行二次开发：

1.  **环境要求**: Node.js (v18+), npm/yarn。
2.  **克隆仓库**:
    ```bash
    git clone https://github.com/Anonymity588/EDA.git
    cd EDA/se-mate
    ```
3.  **安装依赖**:
    ```bash
    npm install
    ```
4.  **开发模式启动**:
    ```bash
    npm run dev
    ```
5.  **构建生产版本**:
    ```bash
    npm run build
    ```

---

## 🗺️ 开发路线图 (Roadmap)

*   [x] **v0.1 (Alpha)**: 核心框架发布，支持 Case 清洗、基础评测与本地检索。
*   [ ] **v0.2**: 引入 Eval Lab 双盲评测 (A/B Test)，支持左右分屏对比模型输出。
*   [ ] **v0.3**: 支持导出 Markdown/PDF 格式的评估测试报告，一键生成日报/周报素材。
*   [ ] **v1.0**: 插件系统，支持接入更多私有化模型 (Ollama) 及企业内部知识库。

---

## 🤝 贡献与反馈 (Feedback)

EDA Mate 目前处于早期预览阶段。如果您是 AI 产品经理或开发者，欢迎提供反馈！

*   **Bug 反馈**: 请直接提交 [Issue](https://github.com/Anonymity588/EDA/issues)。
*   **功能建议**: 欢迎在 Discussion 中讨论您的 AI 工作流痛点。

---

*EDA Mate — Empowering AI PMs to make data-driven decisions.*
