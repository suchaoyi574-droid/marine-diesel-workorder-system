import * as THREE from 'three';
import type { EquipmentComponent } from '../types';
import type { DieselArchitectureKind } from './digitalTwinStatus';

export interface ReciprocatingPart {
  obj: THREE.Object3D;
  basePos: THREE.Vector3;
  axisDir: THREE.Vector3;
  amplitude: number;
  phase: number;
}

export interface SpinningPart {
  obj: THREE.Object3D;
  axis: 'x' | 'y' | 'z';
  speed: number;
}

export interface Component3DNode {
  componentId: string;
  componentName: string;
  group: THREE.Group;
  basePosition: THREE.Vector3;
  explodeOffset: THREE.Vector3;
  labelLocalAnchor: THREE.Vector3;
  statusMaterial: THREE.MeshStandardMaterial;
  glowMaterial: THREE.MeshStandardMaterial;
  accentMaterial: THREE.MeshStandardMaterial;
  interactiveMeshes: THREE.Mesh[];
  reciprocatingParts: ReciprocatingPart[];
  spinningParts: SpinningPart[];
}

export interface BuiltDieselEngine3D {
  rootGroup: THREE.Group;
  componentNodes: Map<string, Component3DNode>;
  chassisTranslucentMaterials: THREE.MeshPhysicalMaterial[];
  chassisSolidMaterials: THREE.MeshStandardMaterial[];
  chassisSpinningParts: SpinningPart[];
  defaultCameraPos: THREE.Vector3;
  defaultTarget: THREE.Vector3;
  dispose: () => void;
}

type ComponentSemanticRole =
  | 'cylinder_head'
  | 'cylinder_liner'
  | 'piston'
  | 'bearing_crank'
  | 'intake_valve'
  | 'exhaust_valve'
  | 'hydraulic_unit'
  | 'fuel_injector'
  | 'fuel_pump'
  | 'lube_pump'
  | 'lube_filter'
  | 'turbocharger'
  | 'air_cooler'
  | 'generic';

function classifyComponentRole(name: string, index: number): ComponentSemanticRole {
  if (name.includes('缸盖')) return 'cylinder_head';
  if (name.includes('缸套')) return 'cylinder_liner';
  if (name.includes('活塞')) return 'piston';
  if (name.includes('轴承') || name.includes('连杆')) return 'bearing_crank';
  if (name.includes('进气阀') || name.includes('进气门')) return 'intake_valve';
  if (name.includes('排气阀') || name.includes('排气门')) return 'exhaust_valve';
  if (name.includes('液压')) return 'hydraulic_unit';
  if (name.includes('喷油器')) return 'fuel_injector';
  if (name.includes('油泵') && !name.includes('机油')) return 'fuel_pump';
  if (name.includes('机油泵') || name.includes('滑油泵')) return 'lube_pump';
  if (name.includes('滤器')) return 'lube_filter';
  if (name.includes('增压')) return 'turbocharger';
  if (name.includes('冷器')) return 'air_cooler';
  const fallbackOrder: ComponentSemanticRole[] = [
    'cylinder_head',
    'cylinder_liner',
    'piston',
    'bearing_crank',
    'intake_valve',
    'exhaust_valve',
    'fuel_injector',
    'fuel_pump',
    'lube_pump',
    'lube_filter',
    'turbocharger',
    'air_cooler',
  ];
  return fallbackOrder[index % fallbackOrder.length] || 'generic';
}

/**
 * 构建三型船用柴油机高精度三维数字孪生几何装配体（纯程序化 PBR 金属材质，零外部资源依赖，支持离线双击与 PWA）
 */
export function buildDieselEngine3DScene(
  arch: DieselArchitectureKind,
  components: EquipmentComponent[]
): BuiltDieselEngine3D {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const rootGroup = new THREE.Group();
  const componentNodes = new Map<string, Component3DNode>();
  const chassisTranslucentMaterials: THREE.MeshPhysicalMaterial[] = [];
  const chassisSolidMaterials: THREE.MeshStandardMaterial[] = [];
  const chassisSpinningParts: SpinningPart[] = [];

  // 共享结构与金属装饰材质
  const darkCastIronMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#1a283d'),
      metalness: 0.72,
      roughness: 0.38,
    })
  );
  chassisSolidMaterials.push(darkCastIronMat);

  const deepSkidMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#0f1a2c'),
      metalness: 0.78,
      roughness: 0.34,
    })
  );
  chassisSolidMaterials.push(deepSkidMat);

  const brushedSteelMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#cbd5e1'),
      metalness: 0.88,
      roughness: 0.22,
    })
  );
  chassisSolidMaterials.push(brushedSteelMat);

  const darkSteelMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#475569'),
      metalness: 0.82,
      roughness: 0.28,
    })
  );
  chassisSolidMaterials.push(darkSteelMat);

  const brassMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#d4a359'),
      metalness: 0.85,
      roughness: 0.25,
    })
  );
  chassisSolidMaterials.push(brassMat);

  // 半透明透视缸体外壳（不拦截射线点击，确保鼠标可直接穿透点击缸套、活塞、连杆与主轴承）
  const blockShellMat = track(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#1e3a5f'),
      metalness: 0.35,
      roughness: 0.2,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  chassisTranslucentMaterials.push(blockShellMat);

  const addGhostMesh = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material = blockShellMat
  ): THREE.Mesh => {
    track(geo);
    const mesh = new THREE.Mesh(geo, mat);
    // 禁用外壳射线拾取，使内部气缸套/活塞/主轴承 100% 可直接点击
    mesh.raycast = () => {};
    parent.add(mesh);
    return mesh;
  };

  const addChassisMesh = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material = darkCastIronMat
  ): THREE.Mesh => {
    track(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    // 结构底盘不拦截部件拾取，避免侧视角下机架肋板遮挡内部活塞或轴承点击
    mesh.raycast = () => {};
    parent.add(mesh);
    return mesh;
  };

  // 为每个业务二级部件创建独立可交互节点与状态 PBR 材质
  const createComponentNode = (
    comp: EquipmentComponent,
    explodeOffset: THREE.Vector3,
    labelLocalAnchor: THREE.Vector3
  ): Component3DNode => {
    const statusMaterial = track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#10b981'),
        emissive: new THREE.Color('#064e3b'),
        emissiveIntensity: 0.28,
        metalness: 0.55,
        roughness: 0.28,
      })
    );
    const glowMaterial = track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#34d399'),
        emissive: new THREE.Color('#10b981'),
        emissiveIntensity: 0.85,
        metalness: 0.3,
        roughness: 0.2,
      })
    );
    const accentMaterial = track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#e2e8f0'),
        metalness: 0.88,
        roughness: 0.2,
      })
    );

    const group = new THREE.Group();
    group.name = `comp-${comp.id}`;
    rootGroup.add(group);

    const node: Component3DNode = {
      componentId: comp.id,
      componentName: comp.name,
      group,
      basePosition: new THREE.Vector3(0, 0, 0),
      explodeOffset,
      labelLocalAnchor,
      statusMaterial,
      glowMaterial,
      accentMaterial,
      interactiveMeshes: [],
      reciprocatingParts: [],
      spinningParts: [],
    };
    componentNodes.set(comp.id, node);
    return node;
  };

  const addPartMesh = (
    node: Component3DNode,
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    matKind: 'status' | 'glow' | 'accent' = 'status'
  ): THREE.Mesh => {
    track(geo);
    const mat =
      matKind === 'glow'
        ? node.glowMaterial
        : matKind === 'accent'
          ? node.accentMaterial
          : node.statusMaterial;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.componentId = node.componentId;
    parent.add(mesh);
    node.interactiveMeshes.push(mesh);
    return mesh;
  };

  // 构建通用飞轮子组件（尾端输出端）
  const buildSpokedFlywheel = (xPos: number, yPos: number, radius: number, thickness: number) => {
    const fwGroup = new THREE.Group();
    fwGroup.position.set(xPos, yPos, 0);
    rootGroup.add(fwGroup);

    const rim = addChassisMesh(
      fwGroup,
      new THREE.CylinderGeometry(radius, radius, thickness, 36),
      darkSteelMat
    );
    rim.rotation.z = Math.PI / 2;

    const gearRing = addChassisMesh(
      fwGroup,
      new THREE.TorusGeometry(radius * 0.98, thickness * 0.22, 10, 40),
      brushedSteelMat
    );
    gearRing.rotation.y = Math.PI / 2;

    const hub = addChassisMesh(
      fwGroup,
      new THREE.CylinderGeometry(radius * 0.34, radius * 0.34, thickness * 1.45, 24),
      brushedSteelMat
    );
    hub.rotation.z = Math.PI / 2;

    for (let s = 0; s < 6; s++) {
      const angle = (s * Math.PI) / 3;
      const spoke = addChassisMesh(
        fwGroup,
        new THREE.BoxGeometry(thickness * 0.7, radius * 1.72, radius * 0.14),
        darkCastIronMat
      );
      spoke.rotation.x = angle;
    }

    chassisSpinningParts.push({ obj: fwGroup, axis: 'x', speed: 1.8 });
  };

  // 构建增压器旋转叶轮（视觉细节）
  const buildTurboImpeller = (
    node: Component3DNode,
    parent: THREE.Object3D,
    radius: number
  ): THREE.Group => {
    const impGroup = new THREE.Group();
    parent.add(impGroup);
    const nose = addPartMesh(
      node,
      impGroup,
      new THREE.ConeGeometry(radius * 0.28, radius * 0.55, 16),
      'accent'
    );
    nose.rotation.z = -Math.PI / 2;

    for (let b = 0; b < 10; b++) {
      const blade = addPartMesh(
        node,
        impGroup,
        new THREE.BoxGeometry(radius * 0.22, radius * 0.85, 0.03),
        'accent'
      );
      blade.rotation.x = (b * Math.PI) / 5;
      blade.rotation.y = 0.32;
    }
    return impGroup;
  };

  // 将当前整机的二级部件按语义角色归类
  const roleMap = new Map<ComponentSemanticRole, EquipmentComponent[]>();
  components.forEach((comp, idx) => {
    const role = classifyComponentRole(comp.name, idx);
    const arr = roleMap.get(role) || [];
    arr.push(comp);
    roleMap.set(role, arr);
  });

  const takeRole = (role: ComponentSemanticRole): EquipmentComponent | undefined => {
    const arr = roleMap.get(role);
    if (!arr || arr.length === 0) return undefined;
    return arr.shift();
  };

  let defaultCameraPos = new THREE.Vector3(8.8, 5.8, 9.6);
  let defaultTarget = new THREE.Vector3(0, 1.9, 0);

  // ============================================================================
  // 架构 1：MAN B&W 6G60ME-C9.2 低速二冲程十字头超长冲程大型船用主柴油机
  // ============================================================================
  if (arch === 'two_stroke_crosshead') {
    defaultCameraPos = new THREE.Vector3(9.4, 6.6, 10.2);
    defaultTarget = new THREE.Vector3(0.1, 2.35, 0);

    const cylCount = 6;
    const spacing = 1.24;
    const startX = -((cylCount - 1) * spacing) / 2; // -3.1 .. +3.1

    // 1. 船体机座滑轨 + 深型底座 Bedplate + A字型机架 + 扫气箱 + 顶部检修走道栏杆
    const skidL = addChassisMesh(
      rootGroup,
      new THREE.BoxGeometry(9.6, 0.22, 0.36),
      deepSkidMat
    );
    skidL.position.set(0, 0.11, 1.32);
    const skidR = addChassisMesh(
      rootGroup,
      new THREE.BoxGeometry(9.6, 0.22, 0.36),
      deepSkidMat
    );
    skidR.position.set(0, 0.11, -1.32);

    const bedplate = addChassisMesh(
      rootGroup,
      new THREE.BoxGeometry(8.6, 0.58, 2.35),
      deepSkidMat
    );
    bedplate.position.set(0, 0.45, 0);

    // 7 道 A 字型机架立柱肋板（中间留出大面积观察窗展示十字头活塞杆与曲轴主轴承）
    for (let i = 0; i <= cylCount; i++) {
      const rx = startX - spacing * 0.5 + i * spacing;
      const rib = addChassisMesh(
        rootGroup,
        new THREE.BoxGeometry(0.14, 2.25, 2.05),
        darkCastIronMat
      );
      rib.position.set(rx, 1.85, 0);
    }

    // 半透明曲轴箱与扫气箱/水套外壳
    const crankcaseShell = addGhostMesh(
      rootGroup,
      new THREE.BoxGeometry(8.05, 1.65, 2.02)
    );
    crankcaseShell.position.set(0, 1.55, 0);

    const jacketShell = addGhostMesh(
      rootGroup,
      new THREE.BoxGeometry(7.9, 1.55, 1.72)
    );
    jacketShell.position.set(0, 3.22, 0);

    // 高位检修踏板平台与安全护栏（大型低速二冲程主机标志性外观）
    const catwalk = addChassisMesh(
      rootGroup,
      new THREE.BoxGeometry(7.9, 0.07, 0.52),
      darkSteelMat
    );
    catwalk.position.set(0, 3.92, 1.18);

    const topRail = addChassisMesh(
      rootGroup,
      new THREE.BoxGeometry(7.9, 0.04, 0.04),
      brassMat
    );
    topRail.position.set(0, 4.46, 1.41);
    for (let p = 0; p < 7; p++) {
      const px = -3.7 + p * 1.23;
      const post = addChassisMesh(
        rootGroup,
        new THREE.CylinderGeometry(0.02, 0.02, 0.54, 8),
        brassMat
      );
      post.position.set(px, 4.19, 1.41);
    }

    // 大直径水平排气管总管（Exhaust Receiver）
    const exhaustReceiver = addChassisMesh(
      rootGroup,
      new THREE.CylinderGeometry(0.46, 0.46, 7.8, 24),
      darkSteelMat
    );
    exhaustReceiver.rotation.z = Math.PI / 2;
    exhaustReceiver.position.set(0.15, 4.82, -1.08);

    // 尾端大型飞轮
    buildSpokedFlywheel(4.55, 0.88, 1.05, 0.26);

    // ---- 12 个业务可点击部件 ----
    // (1) 气缸盖 ×6
    const cHead = takeRole('cylinder_head');
    if (cHead) {
      const node = createComponentNode(
        cHead,
        new THREE.Vector3(0, 1.35, 0),
        new THREE.Vector3(0, 4.35, 0.55)
      );
      for (let i = 0; i < cylCount; i++) {
        const cx = startX + i * spacing;
        const cover = addPartMesh(
          node,
          node.group,
          new THREE.CylinderGeometry(0.49, 0.53, 0.36, 8),
          'status'
        );
        cover.position.set(cx, 4.18, 0);

        const glowRing = addPartMesh(
          node,
          node.group,
          new THREE.TorusGeometry(0.51, 0.028, 8, 24),
          'glow'
        );
        glowRing.rotation.x = Math.PI / 2;
        glowRing.position.set(cx, 4.36, 0);

        for (let b = 0; b < 8; b++) {
          const ang = (b * Math.PI) / 4;
          const stud = addPartMesh(
            node,
            node.group,
            new THREE.CylinderGeometry(0.035, 0.035, 0.14, 8),
            'accent'
          );
          stud.position.set(
            cx + Math.cos(ang) * 0.4,
            4.41,
            Math.sin(ang) * 0.4
          );
        }
      }
    }

    // (2) 气缸套 ×6（超长冲程镀铬缸套 + 冷却环肋）
    const cLiner = takeRole('cylinder_liner');
    if (cLiner) {
      const node = createComponentNode(
        cLiner,
        new THREE.Vector3(0, 0.55, -0.85),
        new THREE.Vector3(-1.2, 3.25, 0.6)
      );
      for (let i = 0; i < cylCount; i++) {
        const cx = startX + i * spacing;
        const liner = addPartMesh(
          node,
          node.group,
          new THREE.CylinderGeometry(0.42, 0.42, 1.38, 24),
          'status'
        );
        liner.position.set(cx, 3.22, 0);

        for (let r = -1; r <= 1; r++) {
          const rib = addPartMesh(
            node,
            node.group,
            new THREE.TorusGeometry(0.44, 0.022, 8, 24),
            'glow'
          );
          rib.rotation.x = Math.PI / 2;
          rib.position.set(cx, 3.22 + r * 0.36, 0);
        }
      }
    }

    // (3) 活塞组件 ×6（活塞头 + 活塞环 + 超长十字头活塞杆 + 十字头滑块，带实时往复运动！）
    const cPiston = takeRole('piston');
    if (cPiston) {
      const node = createComponentNode(
        cPiston,
        new THREE.Vector3(0, 0.2, 1.15),
        new THREE.Vector3(1.2, 2.25, 0.55)
      );
      const phases = [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3, Math.PI, Math.PI / 3, (5 * Math.PI) / 3];
      for (let i = 0; i < cylCount; i++) {
        const cx = startX + i * spacing;
        const pAssy = new THREE.Group();
        pAssy.position.set(cx, 2.45, 0);
        node.group.add(pAssy);

        const crown = addPartMesh(
          node,
          pAssy,
          new THREE.CylinderGeometry(0.37, 0.37, 0.42, 22),
          'status'
        );
        crown.position.set(0, 0.62, 0);

        const ring = addPartMesh(
          node,
          pAssy,
          new THREE.TorusGeometry(0.38, 0.022, 8, 22),
          'glow'
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.set(0, 0.74, 0);

        // 十字头长活塞杆
        const rod = addPartMesh(
          node,
          pAssy,
          new THREE.CylinderGeometry(0.085, 0.085, 1.15, 14),
          'accent'
        );
        rod.position.set(0, -0.1, 0);

        // 十字头滑块
        const crosshead = addPartMesh(
          node,
          pAssy,
          new THREE.BoxGeometry(0.28, 0.24, 0.44),
          'status'
        );
        crosshead.position.set(0, -0.68, 0);

        node.reciprocatingParts.push({
          obj: pAssy,
          basePos: pAssy.position.clone(),
          axisDir: new THREE.Vector3(0, 1, 0),
          amplitude: 0.24,
          phase: phases[i % phases.length],
        });
      }
    }

    // (4) 主轴承与曲轴 ×7
    const cBearing = takeRole('bearing_crank');
    if (cBearing) {
      const node = createComponentNode(
        cBearing,
        new THREE.Vector3(0, -0.95, 0),
        new THREE.Vector3(0, 0.92, 0.75)
      );
      const crankGroup = new THREE.Group();
      crankGroup.position.set(0, 0.92, 0);
      node.group.add(crankGroup);

      const mainShaft = addPartMesh(
        node,
        crankGroup,
        new THREE.CylinderGeometry(0.18, 0.18, 8.3, 20),
        'accent'
      );
      mainShaft.rotation.z = Math.PI / 2;

      for (let i = 0; i < cylCount; i++) {
        const cx = startX + i * spacing;
        const ang = (i * Math.PI) / 3;
        const webL = addPartMesh(
          node,
          crankGroup,
          new THREE.BoxGeometry(0.12, 0.56, 0.26),
          'accent'
        );
        webL.position.set(cx - 0.18, Math.sin(ang) * 0.14, Math.cos(ang) * 0.14);
        webL.rotation.x = -ang;

        const webR = addPartMesh(
          node,
          crankGroup,
          new THREE.BoxGeometry(0.12, 0.56, 0.26),
          'accent'
        );
        webR.position.set(cx + 0.18, Math.sin(ang) * 0.14, Math.cos(ang) * 0.14);
        webR.rotation.x = -ang;
      }
      node.spinningParts.push({ obj: crankGroup, axis: 'x', speed: 1.8 });

      // 7 座主轴承盖瓦座
      for (let i = 0; i <= cylCount; i++) {
        const bx = startX - spacing * 0.5 + i * spacing;
        const saddle = addPartMesh(
          node,
          node.group,
          new THREE.BoxGeometry(0.28, 0.44, 0.72),
          'status'
        );
        saddle.position.set(bx, 0.92, 0);

        const capGlow = addPartMesh(
          node,
          node.group,
          new THREE.BoxGeometry(0.3, 0.08, 0.76),
          'glow'
        );
        capGlow.position.set(bx, 1.16, 0);
      }
    }

    // (5) 排气阀 ×6（MAN B&W 标志性高耸空气弹簧排气阀总成 + 排气弯管）
    const cExhValve = takeRole('exhaust_valve');
    if (cExhValve) {
      const node = createComponentNode(
        cExhValve,
        new THREE.Vector3(0, 2.05, 0),
        new THREE.Vector3(0, 5.25, 0)
      );
      for (let i = 0; i < cylCount; i++) {
        const cx = startX + i * spacing;
        const cage = addPartMesh(
          node,
          node.group,
          new THREE.CylinderGeometry(0.2, 0.26, 0.92, 18),
          'status'
        );
        cage.position.set(cx, 4.82, 0);

        const airSpringDom = addPartMesh(
          node,
          node.group,
          new THREE.CylinderGeometry(0.25, 0.22, 0.34, 18),
          'glow'
        );
        airSpringDom.position.set(cx, 5.42, 0);

        const branch = addPartMesh(
          node,
          node.group,
          new THREE.CylinderGeometry(0.13, 0.13, 0.95, 14),
          'accent'
        );
        branch.rotation.x = Math.PI / 2;
        branch.position.set(cx, 4.82, -0.56);
      }
    }

    // (6) 液压驱动单元 ME-C HCU ×6（侧置液压阀块 + 蓄能器球罐）
    const cHyd = takeRole('hydraulic_unit') || takeRole('intake_valve');
    if (cHyd) {
      const node = createComponentNode(
        cHyd,
        new THREE.Vector3(0, 0.35, 1.45),
        new THREE.Vector3(-0.6, 3.45, 1.05)
      );
      const galleryPipe = addPartMesh(
        node,
        node.group,
        new THREE.CylinderGeometry(0.08, 0.08, 7.2, 14),
        'accent'
      );
      galleryPipe.rotation.z = Math.PI / 2;
      galleryPipe.position.set(0, 3.25, 0.96);

      for (let i = 0; i < cylCount; i++) {
        const cx = startX + i * spacing;
        const hcuBlock = addPartMesh(
          node,
          node.group,
          new THREE.BoxGeometry(0.42, 0.42, 0.32),
          'status'
        );
        hcuBlock.position.set(cx, 3.45, 0.96);

        const accum = addPartMesh(
          node,
          node.group,
          new THREE.SphereGeometry(0.15, 16, 16),
          'glow'
        );
        accum.position.set(cx + 0.12, 3.78, 0.98);
      }
    }

    // (7) 共轨喷油器 ×12（每缸对称双电控喷油器）
    const cInj = takeRole('fuel_injector');
    if (cInj) {
      const node = createComponentNode(
        cInj,
        new THREE.Vector3(0, 1.65, 0.95),
        new THREE.Vector3(1.85, 4.55, 0.45)
      );
      for (let i = 0; i < cylCount; i++) {
        const cx = startX + i * spacing;
        for (const side of [-1, 1]) {
          const inj = addPartMesh(
            node,
            node.group,
            new THREE.CylinderGeometry(0.055, 0.04, 0.46, 12),
            'status'
          );
          inj.position.set(cx + side * 0.22, 4.52, 0.28);
          inj.rotation.x = 0.35;

          const cap = addPartMesh(
            node,
            node.group,
            new THREE.CylinderGeometry(0.07, 0.07, 0.1, 12),
            'glow'
          );
          cap.position.set(cx + side * 0.22, 4.74, 0.36);
          cap.rotation.x = 0.35;
        }
      }
    }

    // (8) 高压油泵与燃油共轨管
    const cFuelPump = takeRole('fuel_pump');
    if (cFuelPump) {
      const node = createComponentNode(
        cFuelPump,
        new THREE.Vector3(-1.3, 0.4, 1.35),
        new THREE.Vector3(-3.65, 2.65, 1.1)
      );
      const pumpBase = addPartMesh(
        node,
        node.group,
        new THREE.BoxGeometry(0.95, 0.72, 0.58),
        'status'
      );
      pumpBase.position.set(-3.65, 2.45, 1.05);

      for (let p = 0; p < 3; p++) {
        const plunger = addPartMesh(
          node,
          node.group,
          new THREE.CylinderGeometry(0.11, 0.13, 0.46, 14),
          'glow'
        );
        plunger.position.set(-3.92 + p * 0.27, 2.98, 1.05);
      }

      const railTube = addPartMesh(
        node,
        node.group,
        new THREE.CylinderGeometry(0.075, 0.075, 6.8, 14),
        'accent'
      );
      railTube.rotation.z = Math.PI / 2;
      railTube.position.set(-0.2, 4.1, 0.72);
    }

    // (9) 机油泵（首端齿轮式主滑油泵 + 驱动电机）
    const cLubePump = takeRole('lube_pump');
    if (cLubePump) {
      const node = createComponentNode(
        cLubePump,
        new THREE.Vector3(-1.45, -0.3, 1.1),
        new THREE.Vector3(-4.35, 1.05, 1.05)
      );
      const housing = addPartMesh(
        node,
        node.group,
        new THREE.CylinderGeometry(0.36, 0.36, 0.62, 20),
        'status'
      );
      housing.rotation.z = Math.PI / 2;
      housing.position.set(-4.35, 0.92, 1.02);

      const motor = addPartMesh(
        node,
        node.group,
        new THREE.CylinderGeometry(0.28, 0.28, 0.58, 18),
        'accent'
      );
      motor.rotation.z = Math.PI / 2;
      motor.position.set(-5.02, 0.92, 1.02);

      const flange = addPartMesh(
        node,
        node.group,
        new THREE.TorusGeometry(0.37, 0.035, 8, 20),
        'glow'
      );
      flange.rotation.y = Math.PI / 2;
      flange.position.set(-4.05, 0.92, 1.02);
    }

    // (10) 双联机油滤器
    const cFilter = takeRole('lube_filter');
    if (cFilter) {
      const node = createComponentNode(
        cFilter,
        new THREE.Vector3(-1.25, 0.1, -1.25),
        new THREE.Vector3(-4.2, 1.75, -0.95)
      );
      for (const dz of [-0.24, 0.24]) {
        const canister = addPartMesh(
          node,
          node.group,
          new THREE.CylinderGeometry(0.21, 0.21, 0.98, 20),
          'status'
        );
        canister.position.set(-4.25, 1.45, -0.95 + dz);

        const dome = addPartMesh(
          node,
          node.group,
          new THREE.SphereGeometry(0.21, 18, 12),
          'glow'
        );
        dome.position.set(-4.25, 1.94, -0.95 + dz);
      }
      const bridge = addPartMesh(
        node,
        node.group,
        new THREE.BoxGeometry(0.26, 0.18, 0.72),
        'accent'
      );
      bridge.position.set(-4.25, 1.62, -0.95);
    }

    // (11) MAN TCA 轴流式涡轮增压器（尾端高位平台 + 旋转压气机叶轮）
    const cTurbo = takeRole('turbocharger');
    if (cTurbo) {
      const node = createComponentNode(
        cTurbo,
        new THREE.Vector3(1.65, 0.95, -1.1),
        new THREE.Vector3(4.15, 4.75, -1.05)
      );
      const tcRoot = new THREE.Group();
      tcRoot.position.set(4.15, 4.55, -1.05);
      node.group.add(tcRoot);

      const turbineBody = addPartMesh(
        node,
        tcRoot,
        new THREE.CylinderGeometry(0.56, 0.62, 0.95, 26),
        'status'
      );
      turbineBody.rotation.z = Math.PI / 2;

      const volute = addPartMesh(
        node,
        tcRoot,
        new THREE.TorusGeometry(0.52, 0.22, 14, 28),
        'glow'
      );
      volute.rotation.y = Math.PI / 2;
      volute.position.set(0.28, 0, 0);

      const silencer = addPartMesh(
        node,
        tcRoot,
        new THREE.CylinderGeometry(0.54, 0.48, 0.62, 24),
        'accent'
      );
      silencer.rotation.z = Math.PI / 2;
      silencer.position.set(0.76, 0, 0);

      const imp = buildTurboImpeller(node, tcRoot, 0.45);
      imp.position.set(1.08, 0, 0);
      node.spinningParts.push({ obj: imp, axis: 'x', speed: 7.5 });
    }

    // (12) 扫气空冷器（尾端大型翅片式箱体热交换器）
    const cCooler = takeRole('air_cooler');
    if (cCooler) {
      const node = createComponentNode(
        cCooler,
        new THREE.Vector3(1.65, 0, -1.35),
        new THREE.Vector3(4.15, 3.05, -1.15)
      );
      const box = addPartMesh(
        node,
        node.group,
        new THREE.BoxGeometry(1.18, 1.15, 1.05),
        'status'
      );
      box.position.set(4.15, 3.05, -1.12);

      for (let f = -2; f <= 2; f++) {
        const fin = addPartMesh(
          node,
          node.group,
          new THREE.BoxGeometry(1.22, 0.06, 1.09),
          'glow'
        );
        fin.position.set(4.15, 3.05 + f * 0.2, -1.12);
      }

      const bonnet = addPartMesh(
        node,
        node.group,
        new THREE.CylinderGeometry(0.32, 0.32, 0.28, 18),
        'accent'
      );
      bonnet.rotation.x = Math.PI / 2;
      bonnet.position.set(4.15, 3.05, -1.72);
    }
  }

  // ============================================================================
  // 架构 2：Wärtsilä 6L46F 6缸直列中速四冲程船用大功率柴油机
  // ============================================================================
  else if (arch === 'four_stroke_inline') {
    defaultCameraPos = new THREE.Vector3(8.4, 5.2, 9.0);
    defaultTarget = new THREE.Vector3(0, 1.85, 0);

    const cylCount = 6;
    const spacing = 1.08;
    const startX = -((cylCount - 1) * spacing) / 2;

    // 紧凑厚重整体式铸铁机身与底座油底壳
    const oilSump = addChassisMesh(
      rootGroup,
      new THREE.BoxGeometry(7.6, 0.52, 1.95),
      deepSkidMat
    );
    oilSump.position.set(0, 0.38, 0);

    const skid = addChassisMesh(
      rootGroup,
      new THREE.BoxGeometry(8.6, 0.16, 2.4),
      deepSkidMat
    );
    skid.position.set(0, 0.08, 0);

    const monoblocShell = addGhostMesh(
      rootGroup,
      new THREE.BoxGeometry(7.2, 2.25, 1.76)
    );
    monoblocShell.position.set(0, 1.78, 0);

    for (let i = 0; i <= cylCount; i++) {
      const rx = startX - spacing * 0.5 + i * spacing;
      const bulkhead = addChassisMesh(
        rootGroup,
        new THREE.BoxGeometry(0.11, 2.2, 1.72),
        darkCastIronMat
      );
      bulkhead.position.set(rx, 1.78, 0);
    }

    buildSpokedFlywheel(4.05, 0.92, 0.92, 0.24);

    // (1) 气缸盖与梯形摇臂罩壳 ×6
    const cHead = takeRole('cylinder_head');
    if (cHead) {
      const node = createComponentNode(
        cHead,
        new THREE.Vector3(0, 1.35, 0),
        new THREE.Vector3(0, 3.45, 0.45)
      );
      for (let i = 0; i < cylCount; i++) {
        const cx = startX + i * spacing;
        const headBase = addPartMesh(
          node,
          node.group,
          new THREE.BoxGeometry(0.88, 0.34, 1.18),
          'status'
        );
        headBase.position.set(cx, 3.08, 0);

        const rockerCover = addPartMesh(
          node,
          node.group,
          new THREE.CylinderGeometry(0.36, 0.46, 0.32, 6),
          'glow'
        );
        rockerCover.rotation.y = Math.PI / 6;
        rockerCover.position.set(cx, 3.41, 0);
      }
    }

    // (2) 合金湿式气缸套 ×6
    const cLiner = takeRole('cylinder_liner');
    if (cLiner) {
      const node = createComponentNode(
        cLiner,
        new THREE.Vector3(0, 0.55, -0.85),
        new THREE.Vector3(-1.05, 2.35, 0.5)
      );
      for (let i = 0; i < cylCount; i++) {
        const cx = startX + i * spacing;
        const liner = addPartMesh(
          node,
          node.group,
          new THREE.CylinderGeometry(0.38, 0.38, 1.12, 24),
          'status'
        );
        liner.position.set(cx, 2.32, 0);

        const collar = addPartMesh(
          node,
          node.group,
          new THREE.TorusGeometry(0.4, 0.025, 8, 22),
          'glow'
        );
        collar.rotation.x = Math.PI / 2;
        collar.position.set(cx, 2.8, 0);
      }
    }

    // (3) 筒状活塞组件 ×6（实时四冲程往复运动）
    const cPiston = takeRole('piston');
    if (cPiston) {
      const node = createComponentNode(
        cPiston,
        new THREE.Vector3(0, 0.25, 1.05),
        new THREE.Vector3(1.05, 2.05, 0.45)
      );
      const phases = [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3, (4 * Math.PI) / 3, (2 * Math.PI) / 3, 0];
      for (let i = 0; i < cylCount; i++) {
        const cx = startX + i * spacing;
        const pGroup = new THREE.Group();
        pGroup.position.set(cx, 2.15, 0);
        node.group.add(pGroup);

        addPartMesh(
          node,
          pGroup,
          new THREE.CylinderGeometry(0.34, 0.34, 0.48, 22),
          'status'
        );
        const topRing = addPartMesh(
          node,
          pGroup,
          new THREE.TorusGeometry(0.35, 0.02, 8, 22),
          'glow'
        );
        topRing.rotation.x = Math.PI / 2;
        topRing.position.set(0, 0.16, 0);

        const pin = addPartMesh(
          node,
          pGroup,
          new THREE.CylinderGeometry(0.07, 0.07, 0.66, 12),
          'accent'
        );
        pin.rotation.x = Math.PI / 2;

        node.reciprocatingParts.push({
          obj: pGroup,
          basePos: pGroup.position.clone(),
          axisDir: new THREE.Vector3(0, 1, 0),
          amplitude: 0.2,
          phase: phases[i % phases.length],
        });
      }
    }

    // (4) 连杆轴承与曲轴连杆大头 ×6
    const cConrod = takeRole('bearing_crank');
    if (cConrod) {
      const node = createComponentNode(
        cConrod,
        new THREE.Vector3(0, -0.85, 0),
        new THREE.Vector3(0, 1.05, 0.65)
      );
      const crankGroup = new THREE.Group();
      crankGroup.position.set(0, 0.92, 0);
      node.group.add(crankGroup);

      const shaft = addPartMesh(
        node,
        crankGroup,
        new THREE.CylinderGeometry(0.16, 0.16, 7.4, 20),
        'accent'
      );
      shaft.rotation.z = Math.PI / 2;
      node.spinningParts.push({ obj: crankGroup, axis: 'x', speed: 2.6 });

      for (let i = 0; i < cylCount; i++) {
        const cx = startX + i * spacing;
        const rodShank = addPartMesh(
          node,
          node.group,
          new THREE.BoxGeometry(0.16, 0.85, 0.18),
          'accent'
        );
        rodShank.position.set(cx, 1.48, 0);

        const bigEnd = addPartMesh(
          node,
          node.group,
          new THREE.CylinderGeometry(0.28, 0.28, 0.28, 18),
          'status'
        );
        bigEnd.rotation.z = Math.PI / 2;
        bigEnd.position.set(cx, 0.96, 0);

        const capRing = addPartMesh(
          node,
          node.group,
          new THREE.TorusGeometry(0.28, 0.025, 8, 18),
          'glow'
        );
        capRing.rotation.y = Math.PI / 2;
        capRing.position.set(cx, 0.96, 0);
      }
    }

    // (5) 进气阀与增压进气歧管 ×6（前侧）
    const cIntake = takeRole('intake_valve');
    if (cIntake) {
      const node = createComponentNode(
        cIntake,
        new THREE.Vector3(0, 0.75, 1.25),
        new THREE.Vector3(-0.5, 3.12, 0.88)
      );
      const manifold = addPartMesh(
        node,
        node.group,
        new THREE.CylinderGeometry(0.22, 0.22, 6.6, 20),
        'status'
      );
      manifold.rotation.z = Math.PI / 2;
      manifold.position.set(-0.1, 3.02, 0.88);

      for (let i = 0; i < cylCount; i++) {
        const cx = startX + i * spacing;
        const runner = addPartMesh(
          node,
          node.group,
          new THREE.CylinderGeometry(0.11, 0.11, 0.42, 14),
          'glow'
        );
        runner.rotation.x = Math.PI / 2;
        runner.position.set(cx, 3.05, 0.62);

        for (const dx of [-0.16, 0.16]) {
          const stem = addPartMesh(
            node,
            node.group,
            new THREE.CylinderGeometry(0.045, 0.07, 0.36, 12),
            'accent'
          );
          stem.position.set(cx + dx, 3.22, 0.26);
        }
      }
    }

    // (6) 排气阀与多脉冲保温排气管 ×6（后侧）
    const cExhaust = takeRole('exhaust_valve');
    if (cExhaust) {
      const node = createComponentNode(
        cExhaust,
        new THREE.Vector3(0, 0.95, -1.25),
        new THREE.Vector3(0.5, 3.35, -0.92)
      );
      const exhPipe = addPartMesh(
        node,
        node.group,
        new THREE.CylinderGeometry(0.26, 0.26, 6.8, 20),
        'status'
      );
      exhPipe.rotation.z = Math.PI / 2;
      exhPipe.position.set(-0.15, 3.32, -0.92);

      for (let i = 0; i < cylCount; i++) {
        const cx = startX + i * spacing;
        const elbow = addPartMesh(
          node,
          node.group,
          new THREE.CylinderGeometry(0.12, 0.12, 0.52, 14),
          'glow'
        );
        elbow.rotation.x = -Math.PI / 3;
        elbow.position.set(cx, 3.24, -0.62);
      }
    }

    // (7) 闭式中央喷油器 ×6
    const cInjector = takeRole('fuel_injector');
    if (cInjector) {
      const node = createComponentNode(
        cInjector,
        new THREE.Vector3(0, 1.75, 0),
        new THREE.Vector3(1.55, 3.72, 0)
      );
      for (let i = 0; i < cylCount; i++) {
        const cx = startX + i * spacing;
        const holder = addPartMesh(
          node,
          node.group,
          new THREE.CylinderGeometry(0.07, 0.055, 0.52, 14),
          'status'
        );
        holder.position.set(cx, 3.68, 0);

        const cap = addPartMesh(
          node,
          node.group,
          new THREE.CylinderGeometry(0.1, 0.1, 0.12, 14),
          'glow'
        );
        cap.position.set(cx, 3.95, 0);
      }
    }

    // (8) 双柱塞单体喷油泵 ×6（凸轮轴侧排布）
    const cInjPump = takeRole('fuel_pump');
    if (cInjPump) {
      const node = createComponentNode(
        cInjPump,
        new THREE.Vector3(0, 0.15, 1.35),
        new THREE.Vector3(0.6, 2.25, 0.98)
      );
      for (let i = 0; i < cylCount; i++) {
        const cx = startX + i * spacing;
        const body = addPartMesh(
          node,
          node.group,
          new THREE.BoxGeometry(0.32, 0.46, 0.28),
          'status'
        );
        body.position.set(cx, 2.22, 0.96);

        const head = addPartMesh(
          node,
          node.group,
          new THREE.CylinderGeometry(0.11, 0.11, 0.22, 14),
          'glow'
        );
        head.position.set(cx, 2.55, 0.96);
      }
    }

    // (9) 齿轮式主机油泵（自由端下部）
    const cLubePump = takeRole('lube_pump');
    if (cLubePump) {
      const node = createComponentNode(
        cLubePump,
        new THREE.Vector3(-1.35, -0.25, 0.85),
        new THREE.Vector3(-3.95, 0.95, 0.72)
      );
      const pump = addPartMesh(
        node,
        node.group,
        new THREE.CylinderGeometry(0.34, 0.34, 0.56, 20),
        'status'
      );
      pump.rotation.z = Math.PI / 2;
      pump.position.set(-3.95, 0.92, 0.68);

      const ring = addPartMesh(
        node,
        node.group,
        new THREE.TorusGeometry(0.35, 0.03, 8, 20),
        'glow'
      );
      ring.rotation.y = Math.PI / 2;
      ring.position.set(-4.22, 0.92, 0.68);
    }

    // (10) 全流式自动反冲洗滑油滤器
    const cFilter = takeRole('lube_filter');
    if (cFilter) {
      const node = createComponentNode(
        cFilter,
        new THREE.Vector3(-1.35, 0.15, -0.95),
        new THREE.Vector3(-3.95, 1.68, -0.78)
      );
      const base = addPartMesh(
        node,
        node.group,
        new THREE.BoxGeometry(0.65, 0.24, 0.65),
        'accent'
      );
      base.position.set(-3.95, 1.08, -0.78);

      const drum = addPartMesh(
        node,
        node.group,
        new THREE.CylinderGeometry(0.28, 0.28, 0.88, 22),
        'status'
      );
      drum.position.set(-3.95, 1.64, -0.78);

      const topCap = addPartMesh(
        node,
        node.group,
        new THREE.CylinderGeometry(0.3, 0.26, 0.14, 22),
        'glow'
      );
      topCap.position.set(-3.95, 2.12, -0.78);
    }

    // (11) 高效率径流涡轮增压器（自由端顶部）
    const cTurbo = takeRole('turbocharger');
    if (cTurbo) {
      const node = createComponentNode(
        cTurbo,
        new THREE.Vector3(-1.55, 1.05, 0),
        new THREE.Vector3(-3.95, 3.65, 0)
      );
      const tcGroup = new THREE.Group();
      tcGroup.position.set(-3.88, 3.45, -0.15);
      node.group.add(tcGroup);

      const casing = addPartMesh(
        node,
        tcGroup,
        new THREE.CylinderGeometry(0.48, 0.52, 0.86, 24),
        'status'
      );
      casing.rotation.z = Math.PI / 2;

      const snail = addPartMesh(
        node,
        tcGroup,
        new THREE.TorusGeometry(0.45, 0.18, 12, 26),
        'glow'
      );
      snail.rotation.y = Math.PI / 2;
      snail.position.set(-0.26, 0, 0);

      const imp = buildTurboImpeller(node, tcGroup, 0.42);
      imp.position.set(-0.56, 0, 0);
      imp.rotation.y = Math.PI;
      node.spinningParts.push({ obj: imp, axis: 'x', speed: 9.0 });
    }

    // (12) 增压空气中冷器（自由端增压器正下方）
    const cIntercooler = takeRole('air_cooler');
    if (cIntercooler) {
      const node = createComponentNode(
        cIntercooler,
        new THREE.Vector3(-1.55, 0.15, 0.35),
        new THREE.Vector3(-3.95, 2.35, 0.22)
      );
      const core = addPartMesh(
        node,
        node.group,
        new THREE.BoxGeometry(0.92, 0.88, 1.12),
        'status'
      );
      core.position.set(-3.92, 2.32, 0.12);

      for (let r = -1; r <= 1; r++) {
        const band = addPartMesh(
          node,
          node.group,
          new THREE.BoxGeometry(0.96, 0.06, 1.16),
          'glow'
        );
        band.position.set(-3.92, 2.32 + r * 0.24, 0.12);
      }
    }
  }

  // ============================================================================
  // 架构 3：MTU 20V 4000 M93L 20缸 90° V型高速四冲程高压共轨推进主机
  // ============================================================================
  else {
    defaultCameraPos = new THREE.Vector3(8.8, 5.4, 9.4);
    defaultTarget = new THREE.Vector3(0.1, 1.65, 0);

    const bankPairs = 10; // 左列 A1..A10 + 右列 B1..B10 = 20 缸！
    const spacing = 0.68;
    const startX = -((bankPairs - 1) * spacing) / 2 - 0.35;
    const bankAngle = 0.72; // ~41.25° 半夹角，构成宽阔 V 型双列气缸

    const sinA = Math.sin(bankAngle);
    const cosA = Math.cos(bankAngle);
    const leftBankAxis = new THREE.Vector3(0, cosA, sinA).normalize();
    const rightBankAxis = new THREE.Vector3(0, cosA, -sinA).normalize();

    // 宽体高速机铝合金/铸铁 V 型底座与透视曲轴箱
    const vSkid = addChassisMesh(
      rootGroup,
      new THREE.BoxGeometry(9.4, 0.16, 2.65),
      deepSkidMat
    );
    vSkid.position.set(0, 0.08, 0);

    const sump = addChassisMesh(
      rootGroup,
      new THREE.BoxGeometry(7.8, 0.52, 1.85),
      deepSkidMat
    );
    sump.position.set(-0.25, 0.4, 0);

    const vCrankShell = addGhostMesh(
      rootGroup,
      new THREE.BoxGeometry(7.35, 1.35, 2.35)
    );
    vCrankShell.position.set(-0.35, 1.38, 0);

    buildSpokedFlywheel(3.85, 0.88, 0.78, 0.22);

    // (1) V20 单体铝合金气缸盖 ×20（A1-A10 与 B1-B10 双列 V 型排布）
    const cHead = takeRole('cylinder_head');
    if (cHead) {
      const node = createComponentNode(
        cHead,
        new THREE.Vector3(0, 1.25, 0),
        new THREE.Vector3(-0.35, 2.65, 1.15)
      );
      for (let i = 0; i < bankPairs; i++) {
        const cx = startX + i * spacing;
        for (const side of [1, -1]) {
          const hGroup = new THREE.Group();
          const dist = 1.62;
          hGroup.position.set(cx, 0.92 + cosA * dist, side * sinA * dist);
          hGroup.rotation.x = side * bankAngle;
          node.group.add(hGroup);

          addPartMesh(
            node,
            hGroup,
            new THREE.BoxGeometry(0.54, 0.24, 0.62),
            'status'
          );
          const cap = addPartMesh(
            node,
            hGroup,
            new THREE.BoxGeometry(0.48, 0.1, 0.54),
            'glow'
          );
          cap.position.set(0, 0.17, 0);
        }
      }
    }

    // (2) 湿式气缸套 ×20（双列 ±41° 倾斜排布）
    const cLiner = takeRole('cylinder_liner');
    if (cLiner) {
      const node = createComponentNode(
        cLiner,
        new THREE.Vector3(0, 0.55, 0),
        new THREE.Vector3(-1.6, 1.85, 0.85)
      );
      for (let i = 0; i < bankPairs; i++) {
        const cx = startX + i * spacing;
        for (const side of [1, -1]) {
          const dist = 1.05;
          const liner = addPartMesh(
            node,
            node.group,
            new THREE.CylinderGeometry(0.24, 0.24, 0.76, 18),
            'status'
          );
          liner.position.set(cx, 0.92 + cosA * dist, side * sinA * dist);
          liner.rotation.x = side * bankAngle;
        }
      }
    }

    // (3) V20 锻造活塞组件 ×20（沿左右两列 V 缸轴线斜向交替往复运动！）
    const cPiston = takeRole('piston');
    if (cPiston) {
      const node = createComponentNode(
        cPiston,
        new THREE.Vector3(0, 0.35, 1.05),
        new THREE.Vector3(0.95, 1.75, 0.78)
      );
      for (let i = 0; i < bankPairs; i++) {
        const cx = startX + i * spacing;
        const baseDist = 1.02;

        // 左列 A 缸活塞
        const pLeft = new THREE.Group();
        pLeft.position.set(cx, 0.92 + cosA * baseDist, sinA * baseDist);
        pLeft.rotation.x = bankAngle;
        node.group.add(pLeft);
        addPartMesh(
          node,
          pLeft,
          new THREE.CylinderGeometry(0.21, 0.21, 0.28, 16),
          'status'
        );
        const rL = addPartMesh(
          node,
          pLeft,
          new THREE.TorusGeometry(0.215, 0.015, 6, 16),
          'glow'
        );
        rL.rotation.x = Math.PI / 2;
        rL.position.set(0, 0.1, 0);
        node.reciprocatingParts.push({
          obj: pLeft,
          basePos: pLeft.position.clone(),
          axisDir: leftBankAxis,
          amplitude: 0.14,
          phase: (i * Math.PI) / 2.5,
        });

        // 右列 B 缸活塞
        const pRight = new THREE.Group();
        pRight.position.set(cx, 0.92 + cosA * baseDist, -sinA * baseDist);
        pRight.rotation.x = -bankAngle;
        node.group.add(pRight);
        addPartMesh(
          node,
          pRight,
          new THREE.CylinderGeometry(0.21, 0.21, 0.28, 16),
          'status'
        );
        const rR = addPartMesh(
          node,
          pRight,
          new THREE.TorusGeometry(0.215, 0.015, 6, 16),
          'glow'
        );
        rR.rotation.x = Math.PI / 2;
        rR.position.set(0, 0.1, 0);
        node.reciprocatingParts.push({
          obj: pRight,
          basePos: pRight.position.clone(),
          axisDir: rightBankAxis,
          amplitude: 0.14,
          phase: (i * Math.PI) / 2.5 + Math.PI / 2,
        });
      }
    }

    // (4) 连杆轴承与 10 拐高速曲轴 ×20
    const cBearing = takeRole('bearing_crank');
    if (cBearing) {
      const node = createComponentNode(
        cBearing,
        new THREE.Vector3(0, -0.85, 0),
        new THREE.Vector3(-0.35, 0.92, 0.65)
      );
      const crankGroup = new THREE.Group();
      crankGroup.position.set(-0.35, 0.88, 0);
      node.group.add(crankGroup);
      const shaft = addPartMesh(
        node,
        crankGroup,
        new THREE.CylinderGeometry(0.14, 0.14, 7.2, 18),
        'accent'
      );
      shaft.rotation.z = Math.PI / 2;
      node.spinningParts.push({ obj: crankGroup, axis: 'x', speed: 4.2 });

      for (let i = 0; i < bankPairs; i++) {
        const cx = startX + i * spacing;
        const journal = addPartMesh(
          node,
          node.group,
          new THREE.CylinderGeometry(0.22, 0.22, 0.32, 16),
          'status'
        );
        journal.rotation.z = Math.PI / 2;
        journal.position.set(cx, 0.88, 0);

        const glowCap = addPartMesh(
          node,
          node.group,
          new THREE.TorusGeometry(0.23, 0.02, 8, 16),
          'glow'
        );
        glowCap.rotation.y = Math.PI / 2;
        glowCap.position.set(cx, 0.88, 0);
      }
    }

    // (5) 进气阀与双列外侧增压空气进气总管
    const cIntake = takeRole('intake_valve');
    if (cIntake) {
      const node = createComponentNode(
        cIntake,
        new THREE.Vector3(0, 0.45, 1.35),
        new THREE.Vector3(0, 2.05, 1.48)
      );
      for (const side of [1, -1]) {
        const manifold = addPartMesh(
          node,
          node.group,
          new THREE.CylinderGeometry(0.16, 0.16, 6.6, 18),
          'status'
        );
        manifold.rotation.z = Math.PI / 2;
        manifold.position.set(-0.35, 2.02, side * 1.45);

        for (let i = 0; i < bankPairs; i += 2) {
          const cx = startX + i * spacing + 0.3;
          const runner = addPartMesh(
            node,
            node.group,
            new THREE.BoxGeometry(0.22, 0.14, 0.34),
            'glow'
          );
          runner.position.set(cx, 2.08, side * 1.25);
        }
      }
    }

    // (6) 排气阀与 V 型夹角中央三层水冷排气管总成（MTU 4000 标志性中央排气谷）
    const cExhaust = takeRole('exhaust_valve');
    if (cExhaust) {
      const node = createComponentNode(
        cExhaust,
        new THREE.Vector3(0, 1.55, 0),
        new THREE.Vector3(0.1, 2.55, 0)
      );
      for (const dz of [-0.22, 0.22]) {
        const valleyPipe = addPartMesh(
          node,
          node.group,
          new THREE.CylinderGeometry(0.17, 0.17, 6.8, 18),
          'status'
        );
        valleyPipe.rotation.z = Math.PI / 2;
        valleyPipe.position.set(-0.15, 2.42, dz);
      }
      for (let i = 0; i < bankPairs; i++) {
        const cx = startX + i * spacing;
        const bridge = addPartMesh(
          node,
          node.group,
          new THREE.BoxGeometry(0.24, 0.18, 0.72),
          'glow'
        );
        bridge.position.set(cx, 2.38, 0);
      }
    }

    // (7) >2000 bar 高压共轨喷油器与双侧不锈钢共轨蓄压管 ×20
    const cInjector = takeRole('fuel_injector');
    if (cInjector) {
      const node = createComponentNode(
        cInjector,
        new THREE.Vector3(0, 1.45, 0.85),
        new THREE.Vector3(-1.4, 2.45, 0.95)
      );
      for (const side of [1, -1]) {
        const commonRail = addPartMesh(
          node,
          node.group,
          new THREE.CylinderGeometry(0.065, 0.065, 6.6, 14),
          'accent'
        );
        commonRail.rotation.z = Math.PI / 2;
        commonRail.position.set(-0.35, 2.48, side * 0.88);

        for (let i = 0; i < bankPairs; i++) {
          const cx = startX + i * spacing;
          const solenoid = addPartMesh(
            node,
            node.group,
            new THREE.CylinderGeometry(0.055, 0.045, 0.34, 10),
            'status'
          );
          solenoid.position.set(cx, 2.42, side * 1.02);
          solenoid.rotation.x = side * bankAngle;

          const top = addPartMesh(
            node,
            node.group,
            new THREE.CylinderGeometry(0.07, 0.07, 0.08, 10),
            'glow'
          );
          top.position.set(cx, 2.56, side * 1.12);
          top.rotation.x = side * bankAngle;
        }
      }
    }

    // (8) 双联共轨高压油泵 ×2（前端 V 谷齿轮驱动）
    const cHpPump = takeRole('fuel_pump');
    if (cHpPump) {
      const node = createComponentNode(
        cHpPump,
        new THREE.Vector3(-1.45, 0.65, 0),
        new THREE.Vector3(-3.95, 2.05, 0)
      );
      for (const dz of [-0.34, 0.34]) {
        const pump = addPartMesh(
          node,
          node.group,
          new THREE.BoxGeometry(0.68, 0.54, 0.46),
          'status'
        );
        pump.position.set(-3.88, 1.92, dz);

        const head = addPartMesh(
          node,
          node.group,
          new THREE.CylinderGeometry(0.16, 0.16, 0.24, 14),
          'glow'
        );
        head.position.set(-3.88, 2.28, dz);
      }
    }

    // (9) 大流量齿轮机油泵（首端下部）
    const cLubePump = takeRole('lube_pump');
    if (cLubePump) {
      const node = createComponentNode(
        cLubePump,
        new THREE.Vector3(-1.5, -0.35, 0.55),
        new THREE.Vector3(-4.05, 0.92, 0.45)
      );
      const body = addPartMesh(
        node,
        node.group,
        new THREE.CylinderGeometry(0.32, 0.32, 0.64, 20),
        'status'
      );
      body.rotation.z = Math.PI / 2;
      body.position.set(-4.05, 0.92, 0.42);

      const collar = addPartMesh(
        node,
        node.group,
        new THREE.TorusGeometry(0.33, 0.03, 8, 18),
        'glow'
      );
      collar.rotation.y = Math.PI / 2;
      collar.position.set(-4.35, 0.92, 0.42);
    }

    // (10) 双联旋装/离心滑油滤器模块
    const cFilter = takeRole('lube_filter');
    if (cFilter) {
      const node = createComponentNode(
        cFilter,
        new THREE.Vector3(-1.35, 0.15, -1.1),
        new THREE.Vector3(-3.85, 1.48, -1.05)
      );
      for (const dx of [-0.22, 0.22]) {
        const can = addPartMesh(
          node,
          node.group,
          new THREE.CylinderGeometry(0.18, 0.18, 0.78, 18),
          'status'
        );
        can.position.set(-3.85 + dx, 1.38, -1.05);

        const cap = addPartMesh(
          node,
          node.group,
          new THREE.SphereGeometry(0.18, 16, 12),
          'glow'
        );
        cap.position.set(-3.85 + dx, 1.77, -1.05);
      }
    }

    // (11) MTU ZR 两级顺序涡轮增压器组（尾端对称双增压蜗壳 + 双旋转叶轮）
    const cSeqTurbo = takeRole('turbocharger');
    if (cSeqTurbo) {
      const node = createComponentNode(
        cSeqTurbo,
        new THREE.Vector3(1.65, 0.95, 0),
        new THREE.Vector3(3.45, 2.75, 0)
      );
      const crossover = addPartMesh(
        node,
        node.group,
        new THREE.CylinderGeometry(0.2, 0.2, 1.35, 16),
        'accent'
      );
      crossover.rotation.x = Math.PI / 2;
      crossover.position.set(3.35, 2.68, 0);

      for (const side of [1, -1]) {
        const tcUnit = new THREE.Group();
        tcUnit.position.set(3.45, 2.68, side * 0.62);
        node.group.add(tcUnit);

        const body = addPartMesh(
          node,
          tcUnit,
          new THREE.CylinderGeometry(0.38, 0.42, 0.74, 22),
          'status'
        );
        body.rotation.z = Math.PI / 2;

        const snail = addPartMesh(
          node,
          tcUnit,
          new THREE.TorusGeometry(0.35, 0.14, 12, 24),
          'glow'
        );
        snail.rotation.y = Math.PI / 2;
        snail.position.set(0.24, 0, 0);

        const imp = buildTurboImpeller(node, tcUnit, 0.33);
        imp.position.set(0.45, 0, 0);
        node.spinningParts.push({ obj: imp, axis: 'x', speed: 11.0 });
      }
    }

    // (12) 尾端对称双增压空气中冷器 ×2
    const cIntercooler = takeRole('air_cooler');
    if (cIntercooler) {
      const node = createComponentNode(
        cIntercooler,
        new THREE.Vector3(1.65, 0.1, 0),
        new THREE.Vector3(3.45, 1.75, 1.15)
      );
      for (const side of [1, -1]) {
        const box = addPartMesh(
          node,
          node.group,
          new THREE.BoxGeometry(0.86, 0.68, 0.78),
          'status'
        );
        box.position.set(3.42, 1.72, side * 0.98);

        const finPlate = addPartMesh(
          node,
          node.group,
          new THREE.BoxGeometry(0.9, 0.08, 0.82),
          'glow'
        );
        finPlate.position.set(3.42, 1.92, side * 0.98);
      }
    }
  }

  // 若用户手工为整机新增了额外的自定义二级部件，自动生成模块化传感器/附件舱节点，确保 100% 部件均可点击操作
  const leftover: EquipmentComponent[] = [];
  roleMap.forEach((arr) => {
    leftover.push(...arr);
  });
  leftover.forEach((extraComp, idx) => {
    const zSide = idx % 2 === 0 ? 1.45 : -1.45;
    const xPos = -2.2 + Math.floor(idx / 2) * 1.1;
    const node = createComponentNode(
      extraComp,
      new THREE.Vector3(0, 0.4, zSide * 0.8),
      new THREE.Vector3(xPos, 1.35, zSide)
    );
    const mod = addPartMesh(
      node,
      node.group,
      new THREE.BoxGeometry(0.55, 0.45, 0.42),
      'status'
    );
    mod.position.set(xPos, 1.2, zSide);
    const beacon = addPartMesh(
      node,
      node.group,
      new THREE.CylinderGeometry(0.12, 0.12, 0.1, 14),
      'glow'
    );
    beacon.position.set(xPos, 1.48, zSide);
  });

  return {
    rootGroup,
    componentNodes,
    chassisTranslucentMaterials,
    chassisSolidMaterials,
    chassisSpinningParts,
    defaultCameraPos,
    defaultTarget,
    dispose: () => {
      for (const item of disposables) {
        try {
          item.dispose();
        } catch {
          // ignore
        }
      }
    },
  };
}
