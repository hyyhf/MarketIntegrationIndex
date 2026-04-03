"""
区域市场一体化动态评估预警系统 - 启动入口

使用方法: uv run main.py
"""
import uvicorn


def main():
    """启动FastAPI服务"""
    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
        log_level="info"
    )


if __name__ == "__main__":
    main()
