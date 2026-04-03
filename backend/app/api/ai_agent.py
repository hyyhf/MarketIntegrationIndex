"""
AI智能体分析API路由
"""
import json
from typing import Optional
from fastapi import APIRouter
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from app.services.ai_agent import analyze_stream


router = APIRouter(prefix="/ai-agent", tags=["ai-agent"])


class AnalyzeRequest(BaseModel):
    """分析请求模型"""
    query: str
    year: Optional[int] = None


@router.post("/analyze")
async def analyze_risk(request: AnalyzeRequest):
    """
    流式分析预警数据
    
    使用AI智能体分析当前的风险预警数据，支持流式输出。
    
    Args:
        request: 包含查询内容和可选年份的请求体
        
    Returns:
        SSE流式响应
    """
    async def generate():
        try:
            async for event in analyze_stream(request.query, request.year):
                # event已经是包含type和content的字典
                data = json.dumps(event, ensure_ascii=False)
                yield f"data: {data}\n\n"
        except Exception as e:
            # 发送错误信息
            error_data = json.dumps({"type": "error", "content": str(e)}, ensure_ascii=False)
            yield f"data: {error_data}\n\n"
        finally:
            # 发送结束标记
            yield "data: [DONE]\n\n"
    
    return StreamingResponse(
        generate(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no"
        }
    )


@router.get("/health")
async def health_check():
    """AI智能体健康检查"""
    return {"status": "healthy", "service": "ai-agent"}
