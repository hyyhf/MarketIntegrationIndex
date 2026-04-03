"""
AI智能体分析服务模块

使用LangChain的create_agent API搭建风险分析智能体，
支持流式输出分析结果。
"""
import json
from typing import AsyncGenerator
from langchain.agents import create_agent
from langchain.tools import tool
from langchain_openai import ChatOpenAI
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models.assessment import AssessmentResult
from app.models.province import Province
from app.models.price_index import PriceIndex


# 系统提示词
SYSTEM_PROMPT = """你是一个专业的区域市场一体化风险分析专家。你的任务是：
1. 解释当前预警结果的现象
2. 挖掘风险产生的深层原因
3. 分析具体是哪些商品类别导致了市场分割

分析时请注意：
- MI指数（市场一体化指数）越低表示风险越高，越高表示市场一体化程度越好
- Seg指数（市场分割度）越高表示市场越分割
- 风险等级分为高(high)、中(medium)、低(low)三级
- 要关注商品类别的价格波动差异对市场分割的影响

请先使用analyze_risk_factors工具获取详细数据，然后基于数据进行深入分析。
分析时请使用中文，并给出具体的建议。"""


def get_db_session() -> Session:
    """获取数据库会话"""
    return next(get_db())


@tool
def analyze_risk_factors(province_name: str = None, year: int = None) -> str:
    """
    分析指定省份或年份的风险因素，挖掘导致高风险的商品类别。
    
    Args:
        province_name: 省份名称（可选，如"北京"、"广东"等）
        year: 年份（可选，如2023）
    
    Returns:
        包含风险因素分析数据的JSON字符串，包括高风险省份列表、MI指数、
        各商品类别的价格波动情况等详细信息。
    """
    db = get_db_session()
    try:
        result = {
            "query_params": {
                "province_name": province_name,
                "year": year
            },
            "high_risk_provinces": [],
            "province_details": {},
            "category_analysis": [],
            "summary": ""
        }
        
        # 构建查询
        query = db.query(AssessmentResult).join(
            Province, AssessmentResult.province_id == Province.id
        )
        
        if year:
            query = query.filter(AssessmentResult.year == year)
        
        if province_name:
            query = query.filter(Province.name.contains(province_name))
        
        # 获取评估结果
        assessments = query.order_by(AssessmentResult.mi_index.asc()).all()
        
        if not assessments:
            result["summary"] = f"未找到{'省份 ' + province_name if province_name else ''}{'年份 ' + str(year) if year else ''}的评估数据"
            return json.dumps(result, ensure_ascii=False)
        
        # 分析高风险省份
        high_risk = [a for a in assessments if a.risk_level == "high"]
        medium_risk = [a for a in assessments if a.risk_level == "medium"]
        low_risk = [a for a in assessments if a.risk_level == "low"]
        
        result["high_risk_provinces"] = [
            {
                "province_name": db.query(Province).filter(Province.id == a.province_id).first().name,
                "mi_index": round(a.mi_index, 4),
                "seg_index": round(a.seg_index, 4),
                "year": a.year
            }
            for a in high_risk[:10]  # 最多返回10个
        ]
        
        # 获取商品类别价格波动分析
        # 分析哪些商品类别可能导致市场分割
        target_year = year if year else (assessments[0].year if assessments else None)
        if target_year:
            # 查询价格指数数据
            price_query = db.query(
                PriceIndex.category,
                Province.name.label("province_name"),
                PriceIndex.value
            ).join(
                Province, PriceIndex.province_id == Province.id
            ).filter(
                PriceIndex.year == target_year
            )
            
            price_data = price_query.all()
            
            # 按类别统计价格波动
            category_stats = {}
            for item in price_data:
                if item.category not in category_stats:
                    category_stats[item.category] = []
                category_stats[item.category].append(item.value)
            
            # 计算各类别的价格差异（标准差作为波动指标）
            import statistics
            for category, prices in category_stats.items():
                if len(prices) > 1:
                    try:
                        std_dev = statistics.stdev(prices)
                        mean_price = statistics.mean(prices)
                        cv = std_dev / mean_price if mean_price > 0 else 0  # 变异系数
                        result["category_analysis"].append({
                            "category": category,
                            "price_volatility": round(std_dev, 4),
                            "coefficient_of_variation": round(cv, 4),
                            "sample_count": len(prices)
                        })
                    except Exception:
                        pass
            
            # 按波动程度排序
            result["category_analysis"].sort(
                key=lambda x: x["coefficient_of_variation"],
                reverse=True
            )
        
        # 生成摘要
        summary_parts = []
        summary_parts.append(f"数据分析完成，共分析{len(assessments)}条评估记录。")
        summary_parts.append(f"其中高风险省份{len(high_risk)}个，中风险{len(medium_risk)}个，低风险{len(low_risk)}个。")
        
        if result["high_risk_provinces"]:
            top_risk = result["high_risk_provinces"][0]
            summary_parts.append(
                f"风险最高的省份是{top_risk['province_name']}，MI指数为{top_risk['mi_index']}。"
            )
        
        if result["category_analysis"]:
            top_volatile = result["category_analysis"][0]
            summary_parts.append(
                f"价格波动最大的商品类别是{top_volatile['category']}，变异系数为{top_volatile['coefficient_of_variation']}。"
            )
        
        result["summary"] = "".join(summary_parts)
        
        return json.dumps(result, ensure_ascii=False, indent=2)
        
    except Exception as e:
        return json.dumps({
            "error": str(e),
            "summary": f"分析过程中出现错误: {str(e)}"
        }, ensure_ascii=False)
    finally:
        db.close()


def create_risk_analyzer_agent():
    """创建风险分析智能体"""
    model = ChatOpenAI(
        model=settings.OPENAI_MODEL_NAME,
        base_url=settings.OPENAI_BASE_URL,
        api_key=settings.OPENAI_API_KEY,
        temperature=0.7,
        streaming=True
    )
    
    return create_agent(
        model=model,
        tools=[analyze_risk_factors],
        system_prompt=SYSTEM_PROMPT
    )


async def analyze_stream(query: str, year: int = None) -> AsyncGenerator[dict, None]:
    """
    异步流式分析生成器，支持消息和工具调用事件
    
    Args:
        query: 用户查询内容
        year: 可选的年份参数
        
    Yields:
        包含事件类型和内容的字典
    """
    agent = create_risk_analyzer_agent()
    
    # 构建消息，明确告诉AI需要分析的年份
    content = query
    if year:
        content = f"请分析{year}年的数据。调用工具时请将year参数设置为{year}。\n\n用户问题：{query}"
    
    # 用于去重的集合，跟踪已处理的tool_call_id
    seen_tool_call_ids = set()
    
    async for mode, chunk in agent.astream(
        {"messages": [{"role": "user", "content": content}]},
        stream_mode=["messages", "updates"]
    ):
        if mode == "messages":
            # messages模式: (message_chunk, metadata)
            if isinstance(chunk, tuple) and len(chunk) == 2:
                message_chunk, metadata = chunk
                
                # 只处理AIMessage/AIMessageChunk，跳过ToolMessage
                msg_type = type(message_chunk).__name__
                if "ToolMessage" in msg_type:
                    continue
                
                # 只输出AI的文本内容
                if hasattr(message_chunk, 'content') and message_chunk.content:
                    yield {"type": "token", "content": message_chunk.content}
                
                # 检查是否有工具调用（去重）
                if hasattr(message_chunk, 'tool_calls') and message_chunk.tool_calls:
                    for tc in message_chunk.tool_calls:
                        # 使用tool_call的id去重
                        tc_id = tc.get("id")
                        if tc_id and tc_id not in seen_tool_call_ids:
                            seen_tool_call_ids.add(tc_id)
                            yield {
                                "type": "tool_call",
                                "id": tc_id,
                                "name": tc.get("name", "unknown"),
                                "args": tc.get("args", {})
                            }
                            
        elif mode == "updates":
            # updates模式: 节点更新
            if isinstance(chunk, dict):
                for node_name, node_output in chunk.items():
                    # 检查是否是工具节点的输出
                    if node_name == "tools" and "messages" in node_output:
                        for msg in node_output["messages"]:
                            if hasattr(msg, 'content'):
                                # 获取tool_call_id以匹配对应的工具调用
                                tc_id = getattr(msg, 'tool_call_id', None)
                                yield {
                                    "type": "tool_result",
                                    "id": tc_id,
                                    "name": getattr(msg, 'name', 'analyze_risk_factors'),
                                    "content": msg.content
                                }

