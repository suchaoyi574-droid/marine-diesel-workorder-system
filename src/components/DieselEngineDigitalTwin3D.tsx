import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  AlertTriangle,
  Archive,
  Box,
  CheckCircle2,
  ClipboardList,
  Clock,
  Cpu,
  Eye,
  FileText,
  Flame,
  Gauge,
  History,
  Layers,
  Maximize2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Tag,
  Wrench,
  Zap,
} from 'lucide-react';
import { useApp, type QuickCreateDraft } from '../context/AppContext';
import type { EngineModel, EquipmentComponent } from '../types';
import { hasPermission } from '../utils/rbac';
import {
  evaluateComponentHealth,
  HEALTH_STATE_CONFIG,
  resolveEngineArchitecture,
  type ComponentHealthMeta,
  type ComponentHealthState,
} from '../utils/digitalTwinStatus';
import {
  buildDieselEngine3DScene,
  type BuiltDieselEngine3D,
} from '../utils/dieselEngine3DBuilder';
import {
  FaultLevelBadge,
  PriorityBadge,
  StatusBadge,
} from './Badges';

interface Props {
  selectedEngineId: string;
  selectedComponentId?: string;
  onSelectEngine: (engineId: string) => void;
  onSelectComponent: (component: EquipmentComponent) => void;
  onCreateWorkOrder: (draft: QuickCreateDraft) => void;
  onOpenWorkOrderDetail: (orderId: string) => void;
}

interface ProjectedPin {
  componentId: string;
  name: string;
  x: number;
  y: number;
  visible: boolean;
}

const ARCH_BADGE_TEXT = {
  two_stroke_crosshead: '低速二冲程 · 十字头超长冲程三维构型',
  four_stroke_inline: '中速四冲程 · 直列六缸筒状活塞三维构型',
  four_stroke_v20: '高速四冲程 · 20缸 90° V型双列共轨三维构型',
} as const;

export const DieselEngineDigitalTwin3D: React.FC<Props> = ({
  selectedEngineId,
  selectedComponentId,
  onSelectEngine,
  onSelectComponent,
  onCreateWorkOrder,
  onOpenWorkOrderDetail,
}) => {
  const { state, currentUser, visibleWorkOrders } = useApp();
  const canCreateOrder = hasPermission(currentUser, 'create_workorder');

  const activeEngine: EngineModel | undefined = useMemo(
    () =>
      state.engines.find((e) => e.id === selectedEngineId) || state.engines[0],
    [state.engines, selectedEngineId]
  );

  const engineComponents = useMemo(
    () =>
      activeEngine
        ? state.components.filter((c) => c.engineId === activeEngine.id)
        : [],
    [state.components, activeEngine]
  );

  const engineSystemsMap = useMemo(
    () => new Map(state.systems.map((s) => [s.id, s])),
    [state.systems]
  );

  const spareCatalogMap = useMemo(
    () => new Map(state.spareCatalog.map((sp) => [sp.partCode, sp])),
    [state.spareCatalog]
  );

  // 支持模拟突发故障演练（可将正常部件标记为红色故障态并点击一键建单；一旦真实建单后即由真实工单接管红色状态）
  const [simulatedFaultIds, setSimulatedFaultIds] = useState<Set<string>>(
    () => new Set()
  );

  // 计算全站每台主机、每个部件的实时四色健康度（物理设备传感器状态基于真实设备与在办工单）
  const allEngineHealthMap = useMemo(() => {
    const map = new Map<string, ComponentHealthMeta>();
    for (const eng of state.engines) {
      const engOrders = state.workOrders.filter((w) => w.engineId === eng.id);
      const comps = state.components.filter((c) => c.engineId === eng.id);
      for (const comp of comps) {
        map.set(
          comp.id,
          evaluateComponentHealth(comp, eng, engOrders, simulatedFaultIds)
        );
      }
    }
    return map;
  }, [state.engines, state.components, state.workOrders, simulatedFaultIds]);

  // 当前主机的四色统计
  const engineHealthCounts = useMemo(() => {
    const counts: Record<ComponentHealthState, number> = {
      fault: 0,
      repairing: 0,
      maintenance_due: 0,
      normal: 0,
    };
    for (const comp of engineComponents) {
      const h = allEngineHealthMap.get(comp.id);
      if (h) counts[h.state] += 1;
    }
    return counts;
  }, [engineComponents, allEngineHealthMap]);

  // 当前在右侧档案舱展示的激活部件（默认自动定位到当前主机第一个故障/在修/首部件）
  const activeComponent: EquipmentComponent | undefined = useMemo(() => {
    if (selectedComponentId) {
      const found = engineComponents.find((c) => c.id === selectedComponentId);
      if (found) return found;
    }
    const firstFault = engineComponents.find(
      (c) => allEngineHealthMap.get(c.id)?.state === 'fault'
    );
    if (firstFault) return firstFault;
    return engineComponents[0];
  }, [selectedComponentId, engineComponents, allEngineHealthMap]);

  const activeHealth = activeComponent
    ? allEngineHealthMap.get(activeComponent.id)
    : undefined;

  // 右侧面板子视图：设备档案 + 历史维修记录同屏/标签切换
  const [inspectorTab, setInspectorTab] = useState<'archive' | 'history' | 'faults'>(
    'archive'
  );

  // 3D 视口交互控制状态
  const [isRunning, setIsRunning] = useState(true);
  const [autoOrbit, setAutoOrbit] = useState(false);
  const [explodeRatio, setExplodeRatio] = useState(0); // 0..1
  const [xRayMode, setXRayMode] = useState(false);
  const [pinMode, setPinMode] = useState<'smart' | 'all' | 'off'>('smart');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ComponentHealthState>(
    'ALL'
  );
  // 领导角色默认开启「点击红色故障部件直接弹出创建维修工单」（同时右侧同步展开该部件档案与历史记录）
  const [directFaultCreate, setDirectFaultCreate] = useState(true);
  const [hoveredCompId, setHoveredCompId] = useState<string | null>(null);
  const [webglError, setWebglError] = useState(false);
  const [pins, setPins] = useState<ProjectedPin[]>([]);

  // Three.js 核心引用
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const builtEngineRef = useRef<BuiltDieselEngine3D | null>(null);
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const cameraFlyRef = useRef<{
    targetPos: THREE.Vector3;
    lookAt: THREE.Vector3;
    framesLeft: number;
  } | null>(null);

  // 供 requestAnimationFrame 闭包零重绑读取的最新状态快照
  const liveStateRef = useRef({
    isRunning,
    autoOrbit,
    explodeRatio,
    xRayMode,
    pinMode,
    statusFilter,
    hoveredCompId,
    activeComponentId: activeComponent?.id || '',
    healthMap: allEngineHealthMap,
  });
  liveStateRef.current = {
    isRunning,
    autoOrbit,
    explodeRatio,
    xRayMode,
    pinMode,
    statusFilter,
    hoveredCompId,
    activeComponentId: activeComponent?.id || '',
    healthMap: allEngineHealthMap,
  };

  // 为指定部件触发新建维修工单（自动预填整机 + 系统 + 部件 + 首条标准故障）
  const triggerCreateOrderForComponent = useCallback(
    (comp: EquipmentComponent, explicitFaultId?: string) => {
      if (!canCreateOrder) return;
      const compFaults = state.faults.filter((f) => f.componentId === comp.id);
      const preferredFault =
        (explicitFaultId &&
          compFaults.find((f) => f.id === explicitFaultId)) ||
        compFaults.find((f) => f.faultLevel === '中级') ||
        compFaults[0];
      onCreateWorkOrder({
        engineId: comp.engineId,
        systemId: comp.systemId,
        componentId: comp.id,
        faultId: preferredFault?.id,
      });
    },
    [canCreateOrder, state.faults, onCreateWorkOrder]
  );

  // 统一处理用户点击任意三维部件（3D 网格拾取 / 3D 悬浮标牌 / 底部部件矩阵）
  const handleInteractComponent = useCallback(
    (
      comp: EquipmentComponent,
      options?: { from3DViewport?: boolean; forceCreateModal?: boolean }
    ) => {
      onSelectComponent(comp);
      const health = allEngineHealthMap.get(comp.id);

      // 相机平滑聚焦至该三维部件方位
      const built = builtEngineRef.current;
      const node = built?.componentNodes.get(comp.id);
      if (built && node && cameraRef.current) {
        const anchor = node.labelLocalAnchor
          .clone()
          .add(node.group.position);
        const offset = new THREE.Vector3(
          anchor.x * 0.25 + 6.4,
          Math.max(3.6, anchor.y + 2.2),
          (anchor.z >= 0 ? 1 : -1) * 6.8
        );
        cameraFlyRef.current = {
          targetPos: offset,
          lookAt: anchor.clone().lerp(built.defaultTarget, 0.45),
          framesLeft: 28,
        };
      }

      // 满足「点击故障部件直接创建维修工单」（仅具备建单权限的领导角色触发）
      if (
        canCreateOrder &&
        (options?.forceCreateModal ||
          (options?.from3DViewport &&
            directFaultCreate &&
            health?.state === 'fault'))
      ) {
        triggerCreateOrderForComponent(comp);
      }
    },
    [
      onSelectComponent,
      allEngineHealthMap,
      canCreateOrder,
      directFaultCreate,
      triggerCreateOrderForComponent,
    ]
  );

  const handleInteractRef = useRef(handleInteractComponent);
  handleInteractRef.current = handleInteractComponent;
  const engineComponentsRef = useRef(engineComponents);
  engineComponentsRef.current = engineComponents;

  // 初始化 Three.js WebGL 渲染管线、工业级金属反射环境与动画主循环
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    const width = Math.max(320, container.clientWidth);
    const height = Math.max(380, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    // 程序化工业机舱 PBR 环境反射贴图（无需外部 HDR 网络请求，100% 离线可用）
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.5, 80);
    camera.position.set(9.0, 5.8, 9.8);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.075;
    controls.minDistance = 4.2;
    controls.maxDistance = 22;
    controls.maxPolarAngle = Math.PI * 0.515;
    controls.target.set(0, 1.9, 0);
    controls.update();
    controlsRef.current = controls;

    // 多层次船用机舱照明系统
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.1);
    keyLight.position.set(10, 14, 11);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 36;
    const d = 8;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.25);
    rimLight.position.set(-11, 7, -9);
    scene.add(rimLight);

    const warmFill = new THREE.DirectionalLight(0xfde68a, 0.55);
    warmFill.position.set(-6, 3, 10);
    scene.add(warmFill);

    // 深海智维数字底座全息网格与方位刻度环
    const floorGeo = new THREE.CircleGeometry(8.8, 64);
    const floorMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#071426'),
      metalness: 0.4,
      roughness: 0.72,
      transparent: true,
      opacity: 0.82,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -0.01;
    floorMesh.receiveShadow = true;
    floorMesh.raycast = () => {};
    scene.add(floorMesh);

    const gridHelper = new THREE.GridHelper(18, 24, 0x1d4ed8, 0x102a4c);
    gridHelper.position.y = 0.005;
    (gridHelper.material as THREE.Material).transparent = true;
    (gridHelper.material as THREE.Material).opacity = 0.42;
    scene.add(gridHelper);

    const ringGeo = new THREE.RingGeometry(6.55, 6.64, 72);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
    });
    const outerRing = new THREE.Mesh(ringGeo, ringMat);
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.position.y = 0.012;
    outerRing.raycast = () => {};
    scene.add(outerRing);

    // 射线拾取（区分拖拽旋转与精准点击）
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const getInteractiveMeshes = (): THREE.Mesh[] => {
      const built = builtEngineRef.current;
      if (!built) return [];
      const list: THREE.Mesh[] = [];
      built.componentNodes.forEach((n) => {
        list.push(...n.interactiveMeshes);
      });
      return list;
    };

    const pickComponentAt = (clientX: number, clientY: number): string | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(getInteractiveMeshes(), false);
      for (const hit of hits) {
        const cid = hit.object.userData?.componentId as string | undefined;
        if (cid) return cid;
      }
      return null;
    };

    const onPointerDown = (ev: PointerEvent) => {
      pointerDownPosRef.current = { x: ev.clientX, y: ev.clientY };
      // 用户手动介入拖拽时停止相机预设飞行
      cameraFlyRef.current = null;
    };

    const onPointerMove = (ev: PointerEvent) => {
      const cid = pickComponentAt(ev.clientX, ev.clientY);
      setHoveredCompId((prev) => (prev === cid ? prev : cid));
      renderer.domElement.style.cursor = cid ? 'pointer' : 'grab';
    };

    const onPointerUp = (ev: PointerEvent) => {
      const down = pointerDownPosRef.current;
      pointerDownPosRef.current = null;
      if (!down) return;
      const dist = Math.hypot(ev.clientX - down.x, ev.clientY - down.y);
      if (dist > 6) return; // 旋转拖拽不触发点击
      const cid = pickComponentAt(ev.clientX, ev.clientY);
      if (!cid) return;
      const comp = engineComponentsRef.current.find((c) => c.id === cid);
      if (comp) {
        handleInteractRef.current(comp, { from3DViewport: true });
      }
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);

    // 自适应容器尺寸
    const resizeObserver = new ResizeObserver(() => {
      if (!container || !rendererRef.current || !cameraRef.current) return;
      const w = Math.max(300, container.clientWidth);
      const h = Math.max(360, container.clientHeight);
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h);
    });
    resizeObserver.observe(container);

    // 60fps 渲染与机械仿真循环
    let rafId = 0;
    let simTime = 0;
    let lastTs = performance.now();
    let pinFrameCounter = 0;
    const tempVec = new THREE.Vector3();

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      const snap = liveStateRef.current;
      if (snap.isRunning) {
        simTime += dt;
      }

      const pulseFast = 0.5 + 0.5 * Math.sin(now * 0.0065);
      const pulseSlow = 0.5 + 0.5 * Math.sin(now * 0.0035);

      const built = builtEngineRef.current;
      if (built) {
        // 1. 透视剖切外壳透明度平滑过渡
        const targetShellOpacity = snap.xRayMode ? 0.13 : 0.36;
        for (const mat of built.chassisTranslucentMaterials) {
          mat.opacity += (targetShellOpacity - mat.opacity) * 0.16;
        }

        // 2. 底盘飞轮旋转
        if (snap.isRunning) {
          for (const sp of built.chassisSpinningParts) {
            sp.obj.rotation[sp.axis] += sp.speed * dt;
          }
        }

        // 3. 各二级部件：爆炸分解插值 + 活塞/叶轮运动 + 四色 PBR 状态发光实时渲染
        built.componentNodes.forEach((node, compId) => {
          // 爆炸视图平滑插值
          tempVec
            .copy(node.explodeOffset)
            .multiplyScalar(snap.explodeRatio)
            .add(node.basePosition);
          node.group.position.lerp(tempVec, 0.16);

          // 活塞/十字头往复运动与增压器叶轮高速旋转
          if (snap.isRunning) {
            for (const rp of node.reciprocatingParts) {
              const disp =
                Math.sin(simTime * 4.2 + rp.phase) * rp.amplitude;
              rp.obj.position
                .copy(rp.basePos)
                .addScaledVector(rp.axisDir, disp);
            }
            for (const sp of node.spinningParts) {
              sp.obj.rotation[sp.axis] += sp.speed * dt;
            }
          }

          // 四色状态材质实时同步（红 / 橙 / 黄 / 绿 + 悬停/选中高亮 + 筛选聚光）
          const health = snap.healthMap.get(compId);
          const hState: ComponentHealthState = health?.state || 'normal';
          const cfg = HEALTH_STATE_CONFIG[hState];
          const isHovered = snap.hoveredCompId === compId;
          const isSelected = snap.activeComponentId === compId;
          const dimmed =
            snap.statusFilter !== 'ALL' && snap.statusFilter !== hState;

          node.statusMaterial.color.set(cfg.hex);
          node.statusMaterial.emissive.set(
            isHovered || isSelected ? cfg.hex : cfg.emissiveHex
          );

          let emissiveBoost = 0.26;
          if (hState === 'fault') {
            emissiveBoost = 0.42 + pulseFast * 0.52;
          } else if (hState === 'repairing') {
            emissiveBoost = 0.34 + pulseSlow * 0.34;
          } else if (hState === 'maintenance_due') {
            emissiveBoost = 0.28 + pulseSlow * 0.18;
          }
          if (isSelected) emissiveBoost += 0.35;
          if (isHovered) emissiveBoost += 0.42;

          node.statusMaterial.emissiveIntensity = dimmed ? 0.05 : emissiveBoost;
          node.statusMaterial.transparent = dimmed;
          node.statusMaterial.opacity = dimmed ? 0.14 : 1;

          node.glowMaterial.color.set(isSelected ? '#ffffff' : cfg.hex);
          node.glowMaterial.emissive.set(cfg.hex);
          node.glowMaterial.emissiveIntensity = dimmed
            ? 0.08
            : Math.min(1.6, emissiveBoost + 0.55);
          node.glowMaterial.transparent = dimmed;
          node.glowMaterial.opacity = dimmed ? 0.12 : 1;

          node.accentMaterial.transparent = dimmed;
          node.accentMaterial.opacity = dimmed ? 0.14 : 1;
        });
      }

      // 相机飞行动画 / 自动环绕展示
      if (cameraFlyRef.current && cameraFlyRef.current.framesLeft > 0) {
        const fly = cameraFlyRef.current;
        camera.position.lerp(fly.targetPos, 0.14);
        controls.target.lerp(fly.lookAt, 0.16);
        fly.framesLeft -= 1;
      } else if (snap.autoOrbit) {
        controls.autoRotate = true;
        controls.autoRotateSpeed = 1.35;
      } else {
        controls.autoRotate = false;
      }

      controls.update();
      renderer.render(scene, camera);

      // 每 3 帧投影一次 3D 悬浮部件标牌坐标，兼顾丝滑跟随与极低 React 渲染开销
      pinFrameCounter = (pinFrameCounter + 1) % 3;
      if (pinFrameCounter === 0 && built) {
        const nextPins: ProjectedPin[] = [];
        const cw = renderer.domElement.clientWidth || 1;
        const ch = renderer.domElement.clientHeight || 1;
        built.componentNodes.forEach((node, cid) => {
          if (snap.pinMode === 'off') return;
          const health = snap.healthMap.get(cid);
          const hState = health?.state || 'normal';
          const shouldShow =
            snap.pinMode === 'all' ||
            cid === snap.activeComponentId ||
            cid === snap.hoveredCompId ||
            hState === 'fault' ||
            hState === 'repairing';
          if (!shouldShow) return;
          if (snap.statusFilter !== 'ALL' && snap.statusFilter !== hState) {
            return;
          }

          tempVec.copy(node.labelLocalAnchor).add(node.group.position);
          tempVec.project(camera);
          const inFront = tempVec.z < 0.999 && tempVec.z > -1.0;
          const px = (tempVec.x * 0.5 + 0.5) * cw;
          const py = (-tempVec.y * 0.5 + 0.5) * ch;
          const inBounds =
            inFront && px > 24 && px < cw - 24 && py > 20 && py < ch - 20;
          nextPins.push({
            componentId: cid,
            name: node.componentName,
            x: Math.round(px),
            y: Math.round(py),
            visible: inBounds,
          });
        });
        setPins(nextPins);
      }
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
      if (builtEngineRef.current) {
        scene.remove(builtEngineRef.current.rootGroup);
        builtEngineRef.current.dispose();
        builtEngineRef.current = null;
      }
      floorGeo.dispose();
      floorMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      envRT.dispose();
      controls.dispose();
      renderer.dispose();
    };
  }, []);

  // 切换三型柴油机（或该机型下部件增删）时重建对应的高精度三维构型并平滑复位视角
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene || !activeEngine) return;

    if (builtEngineRef.current) {
      scene.remove(builtEngineRef.current.rootGroup);
      builtEngineRef.current.dispose();
      builtEngineRef.current = null;
    }

    const arch = resolveEngineArchitecture(activeEngine);
    const built = buildDieselEngine3DScene(arch, engineComponents);
    scene.add(built.rootGroup);
    builtEngineRef.current = built;

    if (cameraRef.current && controlsRef.current) {
      cameraFlyRef.current = {
        targetPos: built.defaultCameraPos.clone(),
        lookAt: built.defaultTarget.clone(),
        framesLeft: 26,
      };
    }
  }, [activeEngine, engineComponents]);

  // 相机快捷视角预设
  const applyCameraPreset = (
    preset: 'iso' | 'front' | 'top' | 'turbo'
  ) => {
    const built = builtEngineRef.current;
    if (!built) return;
    const t = built.defaultTarget.clone();
    let pos = built.defaultCameraPos.clone();
    if (preset === 'front') {
      pos = new THREE.Vector3(0, t.y + 0.8, 11.4);
    } else if (preset === 'top') {
      pos = new THREE.Vector3(0.2, 13.2, 2.2);
    } else if (preset === 'turbo') {
      const arch = activeEngine
        ? resolveEngineArchitecture(activeEngine)
        : 'two_stroke_crosshead';
      pos =
        arch === 'four_stroke_inline'
          ? new THREE.Vector3(-9.5, 4.8, 6.2)
          : new THREE.Vector3(9.8, 5.2, -6.5);
    }
    cameraFlyRef.current = {
      targetPos: pos,
      lookAt: t,
      framesLeft: 26,
    };
  };

  // 当前激活部件的关联系统、推荐备件、可见历史维修记录与标准故障库
  const activeSystem = activeComponent
    ? engineSystemsMap.get(activeComponent.systemId)
    : undefined;

  const activeSpare = activeComponent
    ? spareCatalogMap.get(activeComponent.recommendedSpareCode)
    : undefined;

  const componentHistoryOrders = useMemo(() => {
    if (!activeComponent) return [];
    return visibleWorkOrders
      .filter((w) => w.componentId === activeComponent.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [visibleWorkOrders, activeComponent]);

  const componentStandardFaults = useMemo(() => {
    if (!activeComponent) return [];
    return state.faults.filter((f) => f.componentId === activeComponent.id);
  }, [state.faults, activeComponent]);

  const hoveredComponent = useMemo(
    () =>
      hoveredCompId
        ? engineComponents.find((c) => c.id === hoveredCompId) || null
        : null,
    [hoveredCompId, engineComponents]
  );

  const toggleSimulateFault = (compId: string) => {
    setSimulatedFaultIds((prev) => {
      const next = new Set(prev);
      if (next.has(compId)) next.delete(compId);
      else next.add(compId);
      return next;
    });
  };

  if (!activeEngine) return null;
  const activeArch = resolveEngineArchitecture(activeEngine);

  return (
    <section
      data-testid="diesel-digital-twin-section"
      className="rounded-2xl overflow-hidden border border-slate-800/80 bg-gradient-to-br from-[#061121] via-[#0a1b34] to-[#0d2342] text-white shadow-2xl shadow-navy-950/25"
    >
      {/* 顶部舱段标题 + 三型柴油机三维模型切换条 */}
      <div className="px-4 sm:px-5 py-4 border-b border-sky-400/15 bg-slate-950/45 backdrop-blur-md space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-cyan-400/15 text-cyan-300 border border-cyan-400/30">
                <Cpu className="w-3.5 h-3.5" />
                3D DIGITAL TWIN · 交互式三维数字孪生舱
              </span>
              <span className="text-[11px] text-sky-200/75 font-mono">
                {ARCH_BADGE_TEXT[activeArch]}
              </span>
            </div>
            <h3 className="text-base sm:text-lg font-extrabold tracking-tight text-white flex items-center gap-2">
              <Box className="w-5 h-5 text-cyan-400 shrink-0" />
              船用柴油机交互式三维数字模型与实时健康监测
            </h3>
          </div>

          {/* 领导专属：点击故障部件直接建单快捷开关 */}
          <div className="flex flex-wrap items-center gap-2">
            {canCreateOrder ? (
              <button
                type="button"
                data-testid="toggle-direct-fault-create"
                onClick={() => setDirectFaultCreate((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                  directFaultCreate
                    ? 'bg-rose-500/20 border-rose-400/60 text-rose-200 shadow-sm shadow-rose-950/40'
                    : 'bg-white/5 border-white/15 text-slate-300 hover:bg-white/10'
                }`}
                title="开启后，在三维模型中点击红色故障部件将立即弹出预填好的维修工单创建窗口"
              >
                <Zap className="w-3.5 h-3.5 text-rose-400" />
                点击红色故障件直接建单：{directFaultCreate ? '已开启' : '仅看档案'}
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] bg-white/5 border border-white/10 text-sky-200/80">
                <Eye className="w-3.5 h-3.5 text-cyan-300" />
                点击三维部件可查阅档案与历史维修记录（建单仅限领导）
              </span>
            )}
          </div>
        </div>

        {/* 支持一键切换现有的三种（及全部在管）柴油机型号 */}
        <div
          data-testid="digital-twin-engine-switcher"
          className="grid grid-cols-1 md:grid-cols-3 gap-2.5"
        >
          {state.engines.map((eng) => {
            const isSelected = eng.id === activeEngine.id;
            const comps = state.components.filter((c) => c.engineId === eng.id);
            let fCnt = 0;
            let rCnt = 0;
            let mCnt = 0;
            let nCnt = 0;
            for (const c of comps) {
              const st = allEngineHealthMap.get(c.id)?.state || 'normal';
              if (st === 'fault') fCnt++;
              else if (st === 'repairing') rCnt++;
              else if (st === 'maintenance_due') mCnt++;
              else nCnt++;
            }
            return (
              <button
                key={eng.id}
                type="button"
                data-testid={`twin-switch-engine-${eng.id}`}
                onClick={() => {
                  onSelectEngine(eng.id);
                  setStatusFilter('ALL');
                }}
                className={`text-left rounded-xl px-3.5 py-2.5 border transition-all flex items-center justify-between gap-2 ${
                  isSelected
                    ? 'bg-gradient-to-r from-sky-500/25 via-cyan-500/15 to-indigo-500/20 border-cyan-400 shadow-lg shadow-cyan-950/40 ring-1 ring-cyan-400/40'
                    : 'bg-white/[0.04] border-white/10 hover:bg-white/[0.08] text-slate-300'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/10 text-cyan-200">
                      {eng.modelSeries}
                    </span>
                    <span className="text-[11px] text-sky-200/70 truncate">
                      {eng.cylinders}
                    </span>
                  </div>
                  <div className="text-xs sm:text-sm font-bold text-white truncate mt-1">
                    {eng.name}
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                    {eng.powerKw.toLocaleString()} kW · {eng.ratedRpm} rpm ·{' '}
                    {eng.vesselName}
                  </div>
                </div>

                {/* 四色健康微型遥测球 */}
                <div className="shrink-0 flex flex-col items-end gap-1 text-[10px] font-mono">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30"
                      title="存在故障（红色）"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                      {fCnt}
                    </span>
                    <span
                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-orange-500/20 text-orange-300 border border-orange-500/30"
                      title="正在维修（橙色）"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-orange-500" />
                      {rCnt}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span
                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-yellow-500/20 text-yellow-200 border border-yellow-500/30"
                      title="即将保养（黄色）"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-yellow-400" />
                      {mCnt}
                    </span>
                    <span
                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                      title="正常运行（绿色）"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      {nCnt}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 四色状态图例筛选栏 + 三维机械控制工具栏 */}
      <div className="px-4 sm:px-5 py-2.5 border-b border-white/10 bg-slate-900/60 flex flex-wrap items-center justify-between gap-2.5 text-xs">
        {/* 四色状态图例与一键聚光过滤 */}
        <div
          data-testid="digital-twin-legend"
          className="flex flex-wrap items-center gap-1.5"
        >
          <button
            type="button"
            onClick={() => setStatusFilter('ALL')}
            className={`px-2.5 py-1 rounded-lg font-semibold border transition ${
              statusFilter === 'ALL'
                ? 'bg-cyan-500/25 text-white border-cyan-400'
                : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
            }`}
          >
            全部部件 ({engineComponents.length})
          </button>

          {(
            [
              ['fault', '存在故障（红）', 'bg-rose-500', engineHealthCounts.fault],
              [
                'repairing',
                '正在维修（橙）',
                'bg-orange-500',
                engineHealthCounts.repairing,
              ],
              [
                'maintenance_due',
                '即将保养（黄）',
                'bg-yellow-400',
                engineHealthCounts.maintenance_due,
              ],
              [
                'normal',
                '正常部件（绿）',
                'bg-emerald-500',
                engineHealthCounts.normal,
              ],
            ] as const
          ).map(([stKey, text, dotCls, cnt]) => (
            <button
              key={stKey}
              type="button"
              data-testid={`twin-filter-${stKey}`}
              onClick={() =>
                setStatusFilter((prev) => (prev === stKey ? 'ALL' : stKey))
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-medium border transition ${
                statusFilter === stKey
                  ? 'bg-white/20 text-white border-white/60 shadow-sm'
                  : 'bg-white/[0.04] text-slate-200 border-white/10 hover:bg-white/10'
              }`}
            >
              <span
                className={`w-2.5 h-2.5 rounded-full ${dotCls} ${
                  stKey === 'fault' && cnt > 0 ? 'animate-ping-slow' : ''
                }`}
              />
              <span>{text}</span>
              <strong className="font-mono">{cnt}</strong>
            </button>
          ))}
        </div>

        {/* 三维交互控制按钮组 */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIsRunning((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border transition ${
              isRunning
                ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                : 'bg-white/5 border-white/10 text-slate-300'
            }`}
          >
            {isRunning ? (
              <Pause className="w-3.5 h-3.5" />
            ) : (
              <Play className="w-3.5 h-3.5" />
            )}
            {isRunning ? '运转中' : '已停机'}
          </button>

          <button
            type="button"
            data-testid="btn-twin-explode"
            onClick={() => setExplodeRatio((r) => (r > 0.1 ? 0 : 0.85))}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border transition ${
              explodeRatio > 0.1
                ? 'bg-cyan-500/25 border-cyan-400/60 text-cyan-200'
                : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            爆炸分解
          </button>

          <button
            type="button"
            onClick={() => setXRayMode((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border transition ${
              xRayMode
                ? 'bg-indigo-500/25 border-indigo-400/60 text-indigo-200'
                : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            深度透视
          </button>

          <button
            type="button"
            onClick={() =>
              setPinMode((m) =>
                m === 'smart' ? 'all' : m === 'all' ? 'off' : 'smart'
              )
            }
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border transition ${
              pinMode !== 'off'
                ? 'bg-sky-500/20 border-sky-400/40 text-sky-200'
                : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
            }`}
          >
            <Tag className="w-3.5 h-3.5" />
            {pinMode === 'smart'
              ? '重点标牌'
              : pinMode === 'all'
                ? '全部标牌'
                : '隐藏标牌'}
          </button>

          <button
            type="button"
            onClick={() => setAutoOrbit((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border transition ${
              autoOrbit
                ? 'bg-sky-500/25 border-sky-400/60 text-sky-200'
                : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
            }`}
          >
            <Maximize2 className="w-3.5 h-3.5" />
            环绕
          </button>

          <div className="hidden sm:flex items-center rounded-lg bg-white/5 border border-white/10 p-0.5">
            {(
              [
                ['iso', '轴测'],
                ['front', '正视'],
                ['top', '俯视'],
                ['turbo', '增压端'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => applyCameraPreset(k)}
                className="px-2 py-0.5 rounded text-[11px] text-slate-300 hover:bg-white/10 hover:text-white transition"
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 核心主舱：左侧交互式 Three.js 3D 视口 (7列) + 右侧联动设备档案与历史维修记录舱 (5列) */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* 左侧 3D 模型交互画布 */}
        <div className="lg:col-span-7 xl:col-span-8 relative flex flex-col border-b lg:border-b-0 lg:border-r border-white/10">
          <div className="relative h-[430px] sm:h-[500px] w-full select-none overflow-hidden bg-[radial-gradient(ellipse_at_center,_#102a4c_0%,_#061121_75%)]">
            {/* WebGL 挂载容器 */}
            <div
              ref={mountRef}
              data-testid="diesel-3d-canvas-container"
              className="w-full h-full"
            />

            {/* 无 WebGL 环境优雅降级提示 */}
            {webglError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-slate-950/90">
                <Box className="w-10 h-10 text-cyan-400 mb-2" />
                <p className="text-sm font-bold text-white">
                  当前终端未启用硬件 WebGL，已自动切换至下方交互式数字部件矩阵
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  点击下方任意四色部件按钮即可查阅设备档案、查看历史维修记录或一键创建工单
                </p>
              </div>
            )}

            {/* 左上角实时整机遥测 HUD */}
            <div className="pointer-events-none absolute top-3 left-3 bg-slate-950/75 backdrop-blur-md border border-white/10 rounded-xl px-3 py-2 text-[11px] space-y-1 max-w-[260px]">
              <div className="font-bold text-cyan-300 truncate">
                {activeEngine.name}
              </div>
              <div className="text-slate-300 font-mono flex items-center gap-2">
                <span>RH {activeEngine.runningHours.toLocaleString()} h</span>
                {activeEngine.nextOverhaulHours !== undefined && (
                  <span className="text-amber-300">
                    · 距大修{' '}
                    {Math.max(
                      0,
                      activeEngine.nextOverhaulHours - activeEngine.runningHours
                    )}{' '}
                    h
                  </span>
                )}
              </div>
              <div className="text-[10px] text-slate-400">
                左键拖拽 360° 旋转 · 滚轮缩放 · 点击部件联动
              </div>
            </div>

            {/* 悬停三维部件即时侦测浮窗 */}
            {hoveredComponent && (
              <div className="pointer-events-none absolute top-3 right-3 bg-slate-950/85 backdrop-blur-md border border-cyan-400/40 rounded-xl px-3 py-2 text-xs shadow-xl">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      allEngineHealthMap.get(hoveredComponent.id)?.dotClass ||
                      'bg-emerald-500'
                    }`}
                  />
                  <span className="font-bold text-white">
                    {hoveredComponent.name}
                  </span>
                  <span className="text-[10px] font-mono text-cyan-300">
                    {hoveredComponent.partNumber}
                  </span>
                </div>
                <div className="text-[11px] text-sky-200/80 mt-0.5">
                  状态：{allEngineHealthMap.get(hoveredComponent.id)?.label}
                  {allEngineHealthMap.get(hoveredComponent.id)?.state ===
                    'fault' && canCreateOrder
                    ? ' · 点击直接创建维修工单'
                    : ' · 点击查看档案与维修记录'}
                </div>
              </div>
            )}

            {/* 三维空间实时投影的交互式悬浮部件标牌（点击同样触发选中/故障建单） */}
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              {pins.map((pin) => {
                if (!pin.visible) return null;
                const comp = engineComponents.find(
                  (c) => c.id === pin.componentId
                );
                if (!comp) return null;
                const h = allEngineHealthMap.get(comp.id);
                if (!h) return null;
                const isSelected = activeComponent?.id === comp.id;
                const isFault = h.state === 'fault';
                return (
                  <div
                    key={pin.componentId}
                    style={{
                      left: `${pin.x}px`,
                      top: `${pin.y}px`,
                      transform: 'translate(-50%, -115%)',
                    }}
                    className="pointer-events-auto absolute z-10 flex items-center gap-1"
                  >
                    <button
                      type="button"
                      data-testid={`twin-3d-pin-${comp.id}`}
                      onClick={() =>
                        handleInteractComponent(comp, { from3DViewport: true })
                      }
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold backdrop-blur-md transition shadow-lg ${
                        isSelected
                          ? 'bg-white text-slate-950 ring-2 ring-cyan-400 scale-105'
                          : isFault
                            ? 'bg-rose-600/90 text-white border border-rose-300/80 hover:bg-rose-500'
                            : h.state === 'repairing'
                              ? 'bg-orange-600/85 text-white border border-orange-300/70 hover:bg-orange-500'
                              : h.state === 'maintenance_due'
                                ? 'bg-amber-500/85 text-slate-950 border border-yellow-200/80 hover:bg-amber-400'
                                : 'bg-slate-900/80 text-emerald-200 border border-emerald-400/45 hover:bg-slate-800'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          isSelected ? h.dotClass : 'bg-current'
                        }`}
                      />
                      <span className="whitespace-nowrap">{pin.name}</span>
                      {isFault && canCreateOrder && (
                        <span className="px-1 rounded bg-black/25 text-[10px] font-bold">
                          +建单
                        </span>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* 左下角爆炸分解无级滑块 */}
            <div className="absolute bottom-3 left-3 right-3 sm:right-auto flex items-center gap-2.5 bg-slate-950/75 backdrop-blur-md border border-white/10 rounded-xl px-3 py-1.5 text-[11px]">
              <Layers className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
              <span className="text-slate-300 whitespace-nowrap">分解度</span>
              <input
                type="range"
                aria-label="三维模型爆炸分解度"
                min={0}
                max={100}
                value={Math.round(explodeRatio * 100)}
                onChange={(e) => setExplodeRatio(Number(e.target.value) / 100)}
                className="w-24 sm:w-28 accent-cyan-400 cursor-pointer"
              />
              <span className="font-mono text-cyan-300 w-8 text-right">
                {Math.round(explodeRatio * 100)}%
              </span>
              {(explodeRatio > 0 || xRayMode || statusFilter !== 'ALL') && (
                <button
                  type="button"
                  onClick={() => {
                    setExplodeRatio(0);
                    setXRayMode(false);
                    setStatusFilter('ALL');
                    applyCameraPreset('iso');
                  }}
                  className="text-sky-300 hover:text-white underline ml-1 whitespace-nowrap"
                >
                  复位
                </button>
              )}
            </div>
          </div>

          {/* 底部 12 部件四色快捷导航矩阵（与上方 3D 模型双向同步高亮，支持键盘无障碍操作） */}
          <div className="p-3.5 bg-slate-950/55 border-t border-white/10">
            <div className="flex items-center justify-between text-[11px] text-slate-400 mb-2">
              <span>
                当前机型二级部件数字孪生矩阵（点击三维物件或下方部件卡片均可联动操作）
              </span>
              <span className="text-cyan-300 font-mono">
                共 {engineComponents.length} 个核心部件
              </span>
            </div>
            <div
              data-testid="twin-component-matrix"
              className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2"
            >
              {engineComponents.map((comp) => {
                const h = allEngineHealthMap.get(comp.id);
                if (!h) return null;
                const isSelected = activeComponent?.id === comp.id;
                const dimmed =
                  statusFilter !== 'ALL' && statusFilter !== h.state;
                return (
                  <button
                    key={comp.id}
                    type="button"
                    data-testid={`twin-part-chip-${comp.id}`}
                    onClick={() =>
                      handleInteractComponent(comp, { from3DViewport: true })
                    }
                    className={`group text-left rounded-xl px-2.5 py-2 border transition flex items-center justify-between gap-2 ${
                      isSelected
                        ? 'bg-white/15 border-cyan-400 ring-1 ring-cyan-400/50 text-white'
                        : 'bg-white/[0.04] border-white/10 hover:bg-white/[0.09] text-slate-200'
                    } ${dimmed ? 'opacity-35' : ''}`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-2.5 h-2.5 rounded-full shrink-0 ${h.dotClass}`}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">
                          {comp.name}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {h.label}
                        </div>
                      </div>
                    </div>
                    {h.state === 'fault' && canCreateOrder && (
                      <span className="shrink-0 px-1.5 py-0.5 rounded bg-rose-500/25 border border-rose-400/40 text-rose-200 text-[10px] font-bold">
                        建单
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 右侧：选中三维部件的「设备数字档案 + 历史维修记录 + 故障一键建单」联动舱 */}
        <div
          data-testid="twin-component-inspector"
          className="lg:col-span-5 xl:col-span-4 bg-slate-900/75 p-4 sm:p-5 flex flex-col justify-between gap-4"
        >
          {activeComponent && activeHealth ? (
            <div className="space-y-4">
              {/* 选中部件头部状态卡 */}
              <div className="rounded-xl p-3.5 bg-white/[0.06] border border-white/15 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        data-testid="twin-inspector-health-badge"
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${activeHealth.badgeClass}`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${activeHealth.dotClass}`}
                        />
                        {activeHealth.label}
                      </span>
                      <span className="text-[11px] font-mono text-slate-400">
                        {activeComponent.code}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-sky-200">
                        {activeComponent.criticality}部件
                      </span>
                    </div>
                    <h4
                      data-testid="twin-inspector-part-name"
                      className="text-base font-extrabold text-white mt-1.5"
                    >
                      {activeComponent.name}
                    </h4>
                    <div className="text-[11px] text-slate-300 mt-0.5">
                      所属系统：{activeSystem?.name || activeComponent.systemId} ·
                      图号 <span className="font-mono">{activeComponent.partNumber}</span>
                    </div>
                  </div>
                </div>

                {/* 四色诊断依据横幅 */}
                <div className="rounded-lg bg-slate-950/65 border border-white/10 px-3 py-2 text-xs text-sky-100/90 leading-relaxed flex items-start gap-2">
                  {activeHealth.state === 'fault' ? (
                    <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  ) : activeHealth.state === 'repairing' ? (
                    <Wrench className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" />
                  ) : activeHealth.state === 'maintenance_due' ? (
                    <Clock className="w-4 h-4 text-yellow-400 shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  )}
                  <span>{activeHealth.reason}</span>
                </div>

                {/* 核心快捷动作区：故障部件一键直接创建维修工单 / 模拟突发故障演练 */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {canCreateOrder && (
                    <button
                      type="button"
                      data-testid="btn-twin-create-workorder"
                      onClick={() =>
                        triggerCreateOrderForComponent(activeComponent)
                      }
                      className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold shadow-lg transition ${
                        activeHealth.state === 'fault'
                          ? 'bg-gradient-to-r from-rose-600 to-red-500 hover:from-rose-500 hover:to-red-400 text-white shadow-rose-950/50'
                          : activeHealth.state === 'maintenance_due'
                            ? 'bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950'
                            : 'bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 text-slate-950'
                      }`}
                    >
                      <Plus className="w-4 h-4" />
                      {activeHealth.state === 'fault'
                        ? '针对该故障部件创建维修工单'
                        : activeHealth.state === 'maintenance_due'
                          ? '创建预防性保养工单'
                          : '为此部件新建维修工单'}
                    </button>
                  )}

                  {canCreateOrder &&
                    (activeHealth.state === 'normal' ||
                      activeHealth.state === 'maintenance_due' ||
                      simulatedFaultIds.has(activeComponent.id)) && (
                      <button
                        type="button"
                        data-testid="btn-twin-simulate-fault"
                        onClick={() => toggleSimulateFault(activeComponent.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-semibold border transition ${
                          simulatedFaultIds.has(activeComponent.id)
                            ? 'bg-white/10 border-white/20 text-slate-200 hover:bg-white/15'
                            : 'bg-rose-500/15 border-rose-400/40 text-rose-200 hover:bg-rose-500/25'
                        }`}
                        title="将该部件切换为红色故障报警态，便于演示点击红色故障部件直接创建工单"
                      >
                        <Flame className="w-3.5 h-3.5 text-rose-400" />
                        {simulatedFaultIds.has(activeComponent.id)
                          ? '解除模拟故障'
                          : '模拟故障变红'}
                      </button>
                    )}
                </div>
              </div>

              {/* 档案 / 历史维修记录 / 标准故障预案 切换栏 */}
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-950/70 border border-white/10 text-xs">
                <button
                  type="button"
                  data-testid="twin-tab-archive"
                  onClick={() => setInspectorTab('archive')}
                  className={`py-1.5 px-2 rounded-lg font-semibold flex items-center justify-center gap-1 transition ${
                    inspectorTab === 'archive'
                      ? 'bg-sky-500 text-slate-950 font-bold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  设备档案
                </button>
                <button
                  type="button"
                  data-testid="twin-tab-history"
                  onClick={() => setInspectorTab('history')}
                  className={`py-1.5 px-2 rounded-lg font-semibold flex items-center justify-center gap-1 transition ${
                    inspectorTab === 'history'
                      ? 'bg-sky-500 text-slate-950 font-bold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <History className="w-3.5 h-3.5" />
                  维修记录 ({componentHistoryOrders.length})
                </button>
                <button
                  type="button"
                  data-testid="twin-tab-faults"
                  onClick={() => setInspectorTab('faults')}
                  className={`py-1.5 px-2 rounded-lg font-semibold flex items-center justify-center gap-1 transition ${
                    inspectorTab === 'faults'
                      ? 'bg-sky-500 text-slate-950 font-bold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  故障库 ({componentStandardFaults.length})
                </button>
              </div>

              {/* 子面板 1：设备数字档案 + 最近历史维修预览 */}
              {inspectorTab === 'archive' && (
                <div className="space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-xl bg-white/[0.04] border border-white/10 p-2.5">
                      <div className="text-[11px] text-slate-400">规格与材质</div>
                      <div className="font-semibold text-white mt-0.5">
                        {activeComponent.materialOrSpec}
                      </div>
                    </div>
                    <div className="rounded-xl bg-white/[0.04] border border-white/10 p-2.5">
                      <div className="text-[11px] text-slate-400">单机配装数量</div>
                      <div className="font-mono font-bold text-cyan-300 mt-0.5">
                        {activeComponent.unitQuantity} 件 / 台
                      </div>
                    </div>
                    <div className="rounded-xl bg-white/[0.04] border border-white/10 p-2.5">
                      <div className="text-[11px] text-slate-400">负责维保班组</div>
                      <div className="font-semibold text-white mt-0.5">
                        {activeSystem?.maintainerTeam || '轮机检修班组'}
                      </div>
                    </div>
                    <div className="rounded-xl bg-white/[0.04] border border-white/10 p-2.5">
                      <div className="text-[11px] text-slate-400">推荐备件与库存</div>
                      <div className="font-mono font-semibold text-sky-200 mt-0.5">
                        {activeComponent.recommendedSpareCode}
                        {activeSpare
                          ? `（库存 ${activeSpare.stockQuantity}${activeSpare.unit}）`
                          : ''}
                      </div>
                    </div>
                  </div>

                  {/* 服役寿命消耗进度条 */}
                  <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-300 flex items-center gap-1">
                        <Gauge className="w-3.5 h-3.5 text-cyan-300" />
                        服役寿命消耗监测
                      </span>
                      <span className="font-mono text-sky-200">
                        {activeComponent.currentHours.toLocaleString()} /{' '}
                        {activeComponent.serviceLifeHours.toLocaleString()} h (
                        {activeHealth.lifePercent}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          activeHealth.lifePercent >= 80
                            ? 'bg-rose-500'
                            : activeHealth.lifePercent >= 70
                              ? 'bg-yellow-400'
                              : 'bg-emerald-400'
                        }`}
                        style={{ width: `${activeHealth.lifePercent}%` }}
                      />
                    </div>
                  </div>

                  {/* 同屏直览最近历史维修记录（无需多点一次即可直接看到并点开工单） */}
                  <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-white flex items-center gap-1.5">
                        <ClipboardList className="w-3.5 h-3.5 text-cyan-300" />
                        关联在办与历史维修记录 ({componentHistoryOrders.length})
                      </span>
                      {componentHistoryOrders.length > 2 && (
                        <button
                          type="button"
                          onClick={() => setInspectorTab('history')}
                          className="text-[11px] text-cyan-300 hover:underline"
                        >
                          查看全部 →
                        </button>
                      )}
                    </div>

                    {componentHistoryOrders.length === 0 ? (
                      <div className="py-3 text-center text-[11px] text-slate-400">
                        当前视角下该部件暂无关联维修工单记录
                      </div>
                    ) : (
                      <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                        {componentHistoryOrders.slice(0, 3).map((wo) => (
                          <button
                            key={wo.id}
                            type="button"
                            onClick={() => onOpenWorkOrderDetail(wo.id)}
                            className="w-full text-left rounded-lg bg-slate-950/65 hover:bg-slate-950 border border-white/10 px-2.5 py-2 transition flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono font-bold text-cyan-300">
                                  {wo.orderNo}
                                </span>
                                {wo.cylinderUnit && (
                                  <span className="text-[10px] px-1 rounded bg-white/10 text-slate-300">
                                    {wo.cylinderUnit}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-300 truncate mt-0.5">
                                {wo.faultDescription}
                              </div>
                            </div>
                            <div className="shrink-0">
                              <StatusBadge status={wo.status} />
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 子面板 2：完整历史维修记录列表 */}
              {inspectorTab === 'history' && (
                <div
                  data-testid="twin-history-list"
                  className="space-y-2 max-h-[340px] overflow-y-auto pr-1 text-xs"
                >
                  {componentHistoryOrders.length === 0 ? (
                    <div className="rounded-xl bg-white/[0.04] border border-white/10 py-10 text-center text-slate-400">
                      <Archive className="w-6 h-6 mx-auto mb-1.5 opacity-50" />
                      该部件暂无可见维修记录
                    </div>
                  ) : (
                    componentHistoryOrders.map((wo) => (
                      <button
                        key={wo.id}
                        type="button"
                        onClick={() => onOpenWorkOrderDetail(wo.id)}
                        className="w-full text-left rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 p-3 transition space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-cyan-300">
                            {wo.orderNo}
                          </span>
                          <StatusBadge status={wo.status} />
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <PriorityBadge priority={wo.priority} />
                          <FaultLevelBadge level={wo.faultLevel} />
                          {wo.cylinderUnit && (
                            <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-mono text-sky-200">
                              {wo.cylinderUnit}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-300 line-clamp-2">
                          {wo.faultDescription}
                        </p>
                        <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-white/10">
                          <span>承修：{wo.assigneeName || '待派工'}</span>
                          <span className="font-mono">
                            {wo.status === '已验收'
                              ? `耗时 ${wo.repairHours || '--'}h · 已归档`
                              : wo.createdAt}
                          </span>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}

              {/* 子面板 3：该部件关联的标准故障库（领导可任选一条直接建单） */}
              {inspectorTab === 'faults' && (
                <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1 text-xs">
                  {componentStandardFaults.length === 0 ? (
                    <div className="rounded-xl bg-white/[0.04] border border-white/10 py-10 text-center text-slate-400">
                      当前部件暂无标准故障字典条目
                    </div>
                  ) : (
                    componentStandardFaults.map((flt) => (
                      <div
                        key={flt.id}
                        className="rounded-xl bg-white/[0.05] border border-white/10 p-3 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <FaultLevelBadge level={flt.faultLevel} />
                            <span className="font-mono text-[11px] text-slate-400">
                              {flt.code}
                            </span>
                          </div>
                          {canCreateOrder && (
                            <button
                              type="button"
                              onClick={() =>
                                triggerCreateOrderForComponent(
                                  activeComponent,
                                  flt.id
                                )
                              }
                              className="px-2.5 py-1 rounded-lg bg-rose-500/25 hover:bg-rose-500/40 border border-rose-400/40 text-rose-100 text-[11px] font-bold transition"
                            >
                              以此故障建单
                            </button>
                          )}
                        </div>
                        <div className="font-bold text-white">
                          {flt.faultName}
                        </div>
                        <div className="text-[11px] text-slate-300 leading-relaxed">
                          {flt.symptomSummary}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          ) : null}

          {/* 底部操作说明微提示 */}
          <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-400">
            <span className="flex items-center gap-1">
              <RotateCcw className="w-3 h-3 text-cyan-400" />
              工单状态流转后三维部件颜色自动实时变色
            </span>
            <span className="font-mono text-cyan-300/80">WebGL PBR</span>
          </div>
        </div>
      </div>
    </section>
  );
};
