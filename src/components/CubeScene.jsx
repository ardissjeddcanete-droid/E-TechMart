import { Canvas, useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';

function Controls() {
  const { camera, gl, invalidate } = useThree();
  useEffect(() => {
    const controls = new OrbitControls(camera, gl.domElement);
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.addEventListener('change', invalidate);
    return () => controls.dispose();
  }, [camera, gl, invalidate]);
  return null;
}

function Blocks({ axes, cells, color, mode, rotated, setFocus }) {
  const group = useRef();
  const start = useRef(null);
  const extracting = ['Dice', 'Slice'].includes(mode) && cells.some((c) => !c.selected);
  const max = Math.max(1, ...cells.map((c) => c.value));
  useFrame(({ clock, invalidate }) => {
    start.current ??= clock.elapsedTime;
    const t = Math.min(1, (clock.elapsedTime - start.current) / 0.85);
    const p = 1 - (1 - t) ** 3;
    group.current.rotation.z = mode === 'Pivot' ? ((rotated ? 1 : -1) * (1 - p) * Math.PI) / 2 : 0;
    group.current.children.forEach((mesh, i) => {
      const c = cells[i];
      const gap = mode === 'Drill-down' ? 0.18 + 0.95 * p : mode === 'Roll-up' ? 1.5 - 0.55 * p : 1;
      const [x, y, z] = c.coords.map((v, j) => (v - (axes[j].length - 1) / 2) * gap);
      const shift = extracting ? (c.selected ? 2 : -2) * p : 0;
      mesh.position.set(x + shift, -y, z);
      mesh.scale.setScalar(
        mode === 'Roll-up' ? 0.42 + 0.5 * p : mode === 'Drill-down' ? 0.15 + 0.67 * p : 0.87,
      );
    });
    if (t < 1) invalidate();
  });
  return (
    <group ref={group}>
      {cells.map((c) => (
        <mesh
          key={c.key}
          onClick={(e) => {
            e.stopPropagation();
            setFocus(c.key);
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            setFocus(c.key);
          }}
        >
          <boxGeometry />
          <meshStandardMaterial
            color={c.selected ? color : '#91a1ba'}
            emissive={c.selected ? color : '#000000'}
            emissiveIntensity={c.selected ? (0.42 * c.value) / max : 0}
            transparent={!c.selected}
            opacity={c.selected ? 1 : 0.17}
            depthWrite={c.selected}
          />
        </mesh>
      ))}
    </group>
  );
}
export default function CubeScene(props) {
  return (
    <div style={{ height: 270, cursor: 'grab' }} aria-label="Sales cube. Drag to rotate or select a block.">
      <Canvas frameloop="demand" dpr={[1, 1.5]} camera={{ position: [5, 4, 10], fov: 42 }}>
        <ambientLight intensity={0.95} />
        <directionalLight position={[3, 6, 4]} intensity={2.1} />
        <Blocks key={props.animation} {...props} />
        <Controls />
      </Canvas>
    </div>
  );
}
