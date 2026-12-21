# 预使用素材目录说明

本目录用于存放 3D 羽毛球模拟器的所有外部与预制素材。当前已自动生成第一批音频素材并同步至 `游戏本体/public/assets/`。

## 环境依赖

| 依赖 | 版本要求 | 用途 |
|---|---|---|
| [Python](https://www.python.org/) | ≥ 3.8 | 运行 `generate_audio.py`（仅需标准库：`wave` / `struct` / `math`，无需 pip 安装） |

## 1. 音频素材 (`audio/`)

运行以下命令重新生成全部音效（同时写入 `audio/` 和 `游戏本体/public/assets/audio/`）：

```bash
cd 预使用素材
python generate_audio.py
```

| 文件名 | 用途 | 替换建议 |
|---|---|---|
| `hit_smash.wav` | 重杀甜区爆音 | 清脆爆发感，0.2–0.4s |
| `hit_clear.wav` | 普通高远/平抽击球音 | 高张力球线清脆响声 |
| `hit_drop.wav` | 吊球/网前搓放/发球轻触 | 轻柔短促 |
| `hit_frame.wav` | 打框/被动救球闷响 | 偏闷的碳素拍框声 |
| `net_touch.wav` | 擦网声 | 尼龙网抖动轻响 |
| `floor_bounce.wav` | 羽毛球落地声 | 软木落在地胶的轻叩声 |
| `shoe_squeak.wav` | 球鞋急停摩擦声 | 橡胶鞋底在塑胶场地吱嘎声 |
| `whistle.wav` | 裁判哨声 | 开局/发球提示 |
| `applause.wav` | 得分掌声欢呼 | 1 秒左右室内场馆掌声 |

## 2. 3D 模型扩展槽 (`models/`, 预留)
当前版本使用高精度程序化 3D 风格化模型（室内球馆、标准 13.4m×6.1m 球场、16 根羽毛裙边羽毛球、带拍线球拍、可动骨骼风格化运动员）。
如果你未来下载了 `.glb` 模型（如 Mixamo 角色或 Sketchfab 球拍），可放入 `预使用素材/models/` 并告诉我替换。
