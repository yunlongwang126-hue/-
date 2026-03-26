# Vercel 部署说明

这个项目已经整理成可直接部署到 Vercel 的静态前端应用。

## 部署前确认

- Node.js：`20+`
- 构建命令：`npm run build`
- 输出目录：`dist`
- 部署配置文件：[vercel.json](C:\Users\yunlong.wang\Desktop\test\fashion-retail-dashboard\vercel.json)

## 最快发布路径

### 方案一：通过 GitHub 发布

1. 把 `fashion-retail-dashboard` 上传到 GitHub 仓库
2. 登录 Vercel
3. 点击 `Add New...` -> `Project`
4. 导入你的 GitHub 仓库
5. 关键配置保持如下：

```text
Framework Preset: Vite
Root Directory: fashion-retail-dashboard
Build Command: npm run build
Output Directory: dist
```

6. 点击 `Deploy`
7. 发布完成后，Vercel 会生成公网链接，例如：

```text
https://your-project-name.vercel.app
```

## 容易踩坑的地方

### 1. Root Directory

如果你的仓库根目录不是项目目录，而是像现在这样：

```text
test/
  fashion-retail-dashboard/
```

那么在 Vercel 里一定要把 `Root Directory` 设成：

```text
fashion-retail-dashboard
```

### 2. 首次构建较慢

当前项目包含较大的真实 JSON 数据文件，首次构建和页面首屏加载会偏慢，但不影响部署成功。

### 3. 直接分享链接

部署完成后，把这个链接发给别人即可，别人不需要本地安装 Node.js 或运行命令。

## 本地验证

```bash
cd fashion-retail-dashboard
npm install
npm run build
npm run preview
```

本地预览默认会尝试打开浏览器，地址一般是：

```text
http://localhost:4173
```
