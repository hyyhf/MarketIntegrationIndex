# 区域市场一体化动态评估预警系统 - 后端

基于 FastAPI 构建的后端API服务。

## 技术栈

- **框架**: FastAPI
- **数据库**: SQLite + SQLAlchemy ORM
- **数据处理**: Pandas, NumPy

## 快速开始

### 1. 安装依赖

```bash
cd backend
uv sync
```

### 2. 初始化数据

```bash
# 启动后访问 /api/v1/data/import 导入数据
```

### 3. 启动服务

```bash
uv run uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### 4. 访问API文档

- Swagger UI: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc
