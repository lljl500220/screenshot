#!/bin/bash

# MyExpress 截图服务部署脚本
# 作者: Assistant
# 版本: 1.0.0

set -e  # 遇到错误立即退出

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 配置变量
PROJECT_NAME="myexpress-screenshot"
PROJECT_DIR="/home/qinzhuan/express"
BACKUP_DIR="/home/qinzhuan/backups/express"
LOG_DIR="/var/log/myexpress"
USER="qinzhuan"
NODE_ENV="production"

# 日志函数
log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# 检查是否为 root 用户
check_root() {
    if [[ $EUID -eq 0 ]]; then
        log_error "请不要使用 root 用户运行此脚本"
        exit 1
    fi
}

# 检查必要的命令
check_dependencies() {
    log_info "检查系统依赖..."
    
    local deps=("node" "npm" "pm2")
    for dep in "${deps[@]}"; do
        if ! command -v $dep &> /dev/null; then
            log_error "$dep 未安装，请先安装必要的依赖"
            exit 1
        fi
    done
    
    log_success "系统依赖检查完成"
}

# 创建必要的目录
create_directories() {
    log_info "创建必要的目录..."
    
    # 创建日志目录
    sudo mkdir -p $LOG_DIR
    sudo chown -R $USER:$USER $LOG_DIR
    
    # 创建备份目录
    sudo mkdir -p $BACKUP_DIR
    sudo chown -R $USER:$USER $BACKUP_DIR
    
    # 创建项目目录
    sudo mkdir -p $PROJECT_DIR
    sudo chown -R $USER:$USER $PROJECT_DIR
    
    log_success "目录创建完成"
}

# 备份当前版本
backup_current() {
    if [ -d "$PROJECT_DIR" ] && [ "$(ls -A $PROJECT_DIR)" ]; then
        log_info "备份当前版本..."
        
        local backup_name="backup_$(date +%Y%m%d_%H%M%S)"
        local backup_path="$BACKUP_DIR/$backup_name"
        
        cp -r $PROJECT_DIR $backup_path
        log_success "备份完成: $backup_path"
        
        # 保留最近5个备份
        cd $BACKUP_DIR
        ls -t | tail -n +6 | xargs -r rm -rf
    else
        log_info "没有发现现有版本，跳过备份"
    fi
}

# 停止服务
stop_service() {
    log_info "停止服务..."
    
    if pm2 describe $PROJECT_NAME > /dev/null 2>&1; then
        pm2 stop $PROJECT_NAME
        log_success "服务已停止"
    else
        log_warning "服务未运行"
    fi
}

# 部署代码
deploy_code() {
    log_info "部署代码..."
    
    # 如果是 git 仓库
    if [ -d "$PROJECT_DIR/.git" ]; then
        cd $PROJECT_DIR
        git pull origin main
    else
        log_info "请手动将代码复制到 $PROJECT_DIR"
        read -p "代码复制完成后按回车继续..."
    fi
    
    log_success "代码部署完成"
}

# 安装依赖
install_dependencies() {
    log_info "安装项目依赖..."
    
    cd $PROJECT_DIR
    
    # 安装 Node.js 依赖
    npm install --production
    
    # 安装 Playwright 浏览器
    npx playwright install
    npx playwright install-deps
    
    log_success "依赖安装完成"
}

# 启动服务
start_service() {
    log_info "启动服务..."
    
    cd $PROJECT_DIR
    
    # 启动 PM2 服务
    pm2 start ecosystem.config.js --env $NODE_ENV
    
    # 保存 PM2 配置
    pm2 save
    
    log_success "服务启动完成"
}

# 检查服务状态
check_service() {
    log_info "检查服务状态..."
    
    sleep 5  # 等待服务启动
    
    if pm2 describe $PROJECT_NAME > /dev/null 2>&1; then
        local status=$(pm2 jlist | jq -r ".[] | select(.name==\"$PROJECT_NAME\") | .pm2_env.status")
        
        if [ "$status" = "online" ]; then
            log_success "服务运行正常"
            
            # 测试健康检查
            if curl -f http://localhost:3000/health > /dev/null 2>&1; then
                log_success "健康检查通过"
            else
                log_warning "健康检查失败"
            fi
        else
            log_error "服务启动失败"
            pm2 logs $PROJECT_NAME --lines 10
            exit 1
        fi
    else
        log_error "服务未找到"
        exit 1
    fi
}

# 清理旧的日志文件
cleanup_logs() {
    log_info "清理旧的日志文件..."
    
    find $LOG_DIR -name "*.log" -type f -mtime +7 -delete
    find $PROJECT_DIR/screenshots -name "*.png" -type f -mtime +1 -delete
    find $PROJECT_DIR/screenshots -name "*.jpg" -type f -mtime +1 -delete
    
    log_success "日志清理完成"
}

# 显示部署信息
show_info() {
    log_success "部署完成！"
    echo
    echo "==================================="
    echo "  MyExpress 截图服务部署信息"
    echo "==================================="
    echo "服务名称: $PROJECT_NAME"
    echo "项目目录: $PROJECT_DIR"
    echo "日志目录: $LOG_DIR"
    echo "服务端口: 3000"
    echo "健康检查: http://localhost:3000/health"
    echo "API 文档: http://localhost:3000/api/docs"
    echo "==================================="
    echo
    echo "常用命令:"
    echo "  查看状态: pm2 status"
    echo "  查看日志: pm2 logs $PROJECT_NAME"
    echo "  重启服务: pm2 restart $PROJECT_NAME"
    echo "  停止服务: pm2 stop $PROJECT_NAME"
    echo "  重载服务: pm2 reload $PROJECT_NAME"
    echo
}

# 主函数
main() {
    log_info "开始部署 MyExpress 截图服务..."
    
    check_root
    check_dependencies
    create_directories
    backup_current
    stop_service
    deploy_code
    install_dependencies
    start_service
    check_service
    cleanup_logs
    show_info
    
    log_success "部署流程完成！"
}

# 脚本参数处理
case "${1:-deploy}" in
    "deploy")
        main
        ;;
    "start")
        start_service
        check_service
        ;;
    "stop")
        stop_service
        ;;
    "restart")
        stop_service
        start_service
        check_service
        ;;
    "status")
        pm2 status
        ;;
    "logs")
        pm2 logs $PROJECT_NAME
        ;;
    "cleanup")
        cleanup_logs
        ;;
    "backup")
        backup_current
        ;;
    *)
        echo "用法: $0 {deploy|start|stop|restart|status|logs|cleanup|backup}"
        echo
        echo "命令说明:"
        echo "  deploy  - 完整部署流程"
        echo "  start   - 启动服务"
        echo "  stop    - 停止服务"
        echo "  restart - 重启服务"
        echo "  status  - 查看状态"
        echo "  logs    - 查看日志"
        echo "  cleanup - 清理日志"
        echo "  backup  - 备份当前版本"
        exit 1
        ;;
esac
