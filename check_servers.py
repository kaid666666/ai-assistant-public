import concurrent.futures
import requests
from tqdm import tqdm
from server_addresses import parse_server_address, normalize_server_list

def check_server(server):
    parsed = parse_server_address(server)
    if not parsed:
        return None
    normalized_server = parsed[0]
    try:
        with requests.Session() as session:
            session.trust_env = False
            response = session.get(f"http://{normalized_server}/api/tags", timeout=(2, 3))
        if response.status_code != 200:
            return None
        data = response.json()
        models = data.get("models") if isinstance(data, dict) else None
        return normalized_server if isinstance(models, list) and models else None
    except (requests.RequestException, ValueError):
        return None

def check_all_servers(input_file='server_ips.txt', output_file='available_servers.txt'):
    # 读取服务器列表
    with open(input_file, 'r', encoding='utf-8') as f:
        servers = f.readlines()
    
    # 去除空行、畸形地址和重复服务器
    servers = normalize_server_list(servers)
    
    available_servers = []
    total = len(servers)
    
    print(f"开始检测 {total} 个服务器...")
    if total == 0:
        open(output_file, 'w', encoding='utf-8').close()
        print(f"已将空可用服务器列表保存至 {output_file}")
        return
    
    # 使用线程池加速检测
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as executor:
        futures = [executor.submit(check_server, server) for server in servers]
        
        # 使用tqdm显示进度条
        for future in tqdm(concurrent.futures.as_completed(futures), total=total):
            result = future.result()
            if result:
                available_servers.append(result)
    available_servers = sorted(set(available_servers))
    
    # 将可用服务器写入文件
    with open(output_file, 'w', encoding='utf-8') as f:
        for server in available_servers:
            f.write(f"{server}\n")
    
    print(f"\n检测完成！")
    print(f"共检测 {total} 个服务器")
    print(f"可用服务器 {len(available_servers)} 个")
    print(f"已将可用服务器列表保存至 {output_file}")

if __name__ == "__main__":
    check_all_servers()
