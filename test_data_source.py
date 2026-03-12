"""
测试数据源连接
"""
import requests
import json

# 请替换成你的真实 Token
TUSHARE_TOKEN = "请替换成你的真实 Token"

def test_tushare():
    """测试 Tushare 连接"""
    url = "http://api.tushare.pro"
    
    # 测试获取交易日历
    payload = {
        "api_name": "trade_cal",
        "token": TUSHARE_TOKEN,
        "params": {
            "exchange": "SSE",
            "start_date": "20240101",
            "end_date": "20240110",
            "fields": "cal_date,is_open"
        }
    }
    
    try:
        resp = requests.post(url, json=payload, timeout=10)
        resp.raise_for_status()
        result = resp.json()
        
        print("=" * 50)
        print("Tushare 连接测试结果")
        print("=" * 50)
        
        if result.get('code') == 0:
            print("✅ 连接成功！")
            data = result.get('data', {})
            items = data.get('items', [])
            print(f"获取到 {len(items)} 条交易日历数据")
            
            if items:
                print("\n示例数据（前 3 天）:")
                for item in items[:3]:
                    date = item[0]
                    is_open = "开盘" if item[1] == 1 else "休市"
                    print(f"  {date}: {is_open}")
            
            print("\nToken 剩余积分:")
            # 获取积分信息
            score_payload = {
                "api_name": "score",
                "token": TUSHARE_TOKEN,
                "params": {}
            }
            score_resp = requests.post(url, json=score_payload, timeout=10)
            score_result = score_resp.json()
            if score_result.get('code') == 0:
                score = score_result.get('data', {}).get('score', 0)
                print(f"  {score} 积分")
        else:
            print("❌ 连接失败")
            print(f"错误代码：{result.get('code')}")
            print(f"错误信息：{result.get('msg')}")
            
    except Exception as e:
        print(f"❌ 测试失败：{e}")

if __name__ == "__main__":
    if TUSHARE_TOKEN == "请替换成你的真实 Token":
        print("⚠️ 请先替换成你的真实 Token！")
        print("\n获取 Token 步骤：")
        print("1. 访问 https://tushare.pro")
        print("2. 登录账号")
        print("3. 进入个人中心 → 接口 TOKEN")
        print("4. 复制 Token 并替换脚本中的值")
    else:
        test_tushare()
