## 1. 架构设计

```mermaid
graph TD
    subgraph 前端
        A[React 组件] --> B[Canvas 渲染引擎]
        A --> C[气种-水力学模型计算]
        A --> D[API 客户端]
    end
    
    subgraph 后端
        E[Express 服务器] --> F[RESTful API]
        F --> G[数据验证中间件]
        G --> H[SQLite 数据库]
    end
    
    D --> F
```

## 2. 技术描述
- 前端：React@18 + TypeScript + Vite + TailwindCSS@3
- 后端：Node.js + Express@4
- 数据库：SQLite3 + better-sqlite3
- 可视化：HTML5 Canvas API
- 初始化工具：Vite

## 3. 目录结构
```
project/
├── client/                 # 前端项目
│   ├── src/
│   │   ├── components/    # React组件
│   │   ├── models/        # 水力学模型
│   │   ├── utils/         # 工具函数
│   │   ├── api/           # API客户端
│   │   └── types/         # TypeScript类型
│   └── package.json
├── server/                # 后端项目
│   ├── src/
│   │   ├── controllers/   # 控制器
│   │   ├── models/        # 数据模型
│   │   ├── routes/        # 路由
│   │   └── db/            # 数据库配置
│   └── package.json
└── README.md
```

## 4. 路由定义

### 前端路由
| 路由 | 页面 | 功能 |
|-------|------|------|
| / | 模拟主界面 | 核心模拟功能 |
| /snapshots | 快照列表 | 历史快照管理 |

### 后端 API 路由
| 方法 | 路由 | 功能 |
|------|------|------|
| GET | /api/snapshots | 获取所有快照 |
| GET | /api/snapshots/:id | 获取单个快照 |
| POST | /api/snapshots | 创建新快照 |
| DELETE | /api/snapshots/:id | 删除快照 |
| GET | /api/params | 获取默认参数 |
| PUT | /api/params | 更新默认参数 |

## 5. 数据模型

### 5.1 实体关系图
```mermaid
erDiagram
    SNAPSHOT {
        INTEGER id PK
        TEXT name
        REAL soil_drought
        REAL transpiration_pull
        REAL water_potential
        REAL embolism_rate
        TEXT vessel_states
        DATETIME created_at
    }
    
    PARAMS {
        INTEGER id PK
        REAL default_soil_drought
        REAL default_transpiration_pull
        REAL vessel_count
        REAL vessel_diameter
        REAL critical_pressure
        DATETIME updated_at
    }
```

### 5.2 数据库初始化脚本
```sql
CREATE TABLE IF NOT EXISTS snapshots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    soil_drought REAL NOT NULL,
    transpiration_pull REAL NOT NULL,
    water_potential REAL NOT NULL,
    embolism_rate REAL NOT NULL,
    vessel_states TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS params (
    id INTEGER PRIMARY KEY,
    default_soil_drought REAL DEFAULT 0.3,
    default_transpiration_pull REAL DEFAULT 0.5,
    vessel_count INTEGER DEFAULT 12,
    vessel_diameter REAL DEFAULT 40,
    critical_pressure REAL DEFAULT -1.5,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

INSERT OR IGNORE INTO params (id) VALUES (1);
```

## 6. 核心算法

### 6.1 气种-水力学模型简化版
```typescript
interface Vessel {
    id: number;
    x: number;
    y: number;
    radius: number;
    waterLevel: number;
    embolized: boolean;
    embolismProgress: number;
}

// 水势计算
function calculateWaterPotential(soilDrought: number, transpirationPull: number): number {
    return - (soilDrought * 2 + transpirationPull * 1.5);
}

// 栓塞概率计算
function calculateEmbolismProbability(waterPotential: number, criticalPressure: number): number {
    const pressureDiff = waterPotential - criticalPressure;
    return pressureDiff < 0 ? Math.exp(pressureDiff * 2) : 0;
}

// 栓塞扩散模拟
function simulateEmbolismSpread(vessels: Vessel[], embolismProb: number): void {
    vessels.forEach(vessel => {
        if (!vessel.embolized && Math.random() < embolismProb * 0.01) {
            vessel.embolized = true;
            vessel.embolismProgress = 0;
        }
        if (vessel.embolized && vessel.embolismProgress < 1) {
            vessel.embolismProgress += 0.02;
            vessel.waterLevel = Math.max(0, vessel.waterLevel - 0.02);
        }
    });
}
```

## 7. 类型定义

```typescript
// 快照类型
interface Snapshot {
    id: number;
    name: string;
    soilDrought: number;
    transpirationPull: number;
    waterPotential: number;
    embolismRate: number;
    vesselStates: string;
    createdAt: string;
}

// 模拟参数类型
interface SimulationParams {
    soilDrought: number;
    transpirationPull: number;
    vesselCount: number;
    vesselDiameter: number;
    criticalPressure: number;
}

// 导管状态类型
interface VesselState {
    id: number;
    x: number;
    y: number;
    radius: number;
    waterLevel: number;
    embolized: boolean;
    embolismProgress: number;
}
```
