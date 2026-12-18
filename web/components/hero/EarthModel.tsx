"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import * as THREE from "three";

interface EarthModelProps {
  pointerRef: React.RefObject<{ x: number; y: number }>;
  scrollProgressRef: React.RefObject<number>;
  reducedMotion: boolean;
}

const ATMOSPHERE_VERTEX = `
  varying vec3 vNormal;
  varying vec3 vViewPosition;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vViewPosition = -mvPosition.xyz;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const ATMOSPHERE_FRAGMENT = `
  varying vec3 vNormal;
  varying vec3 vViewPosition;
  void main() {
    vec3 viewDir = normalize(vViewPosition);
    float fresnel = 1.0 - max(dot(viewDir, normalize(vNormal)), 0.0);
    float rim = pow(fresnel, 3.6);
    vec3 skyColor = vec3(0.45, 0.71, 0.98);
    gl_FragColor = vec4(skyColor, rim * 0.34);
  }
`;

export function EarthModel({
  pointerRef,
  scrollProgressRef,
  reducedMotion,
}: EarthModelProps) {
  const groupRef = useRef<THREE.Group>(null);
  const earthRef = useRef<THREE.Mesh>(null);
  const cloudsRef = useRef<THREE.Mesh>(null);

  const textures = useLoader(THREE.TextureLoader, [
    "/textures/earth_atmos_2048.jpg",
    "/textures/earth_normal_2048.jpg",
    "/textures/earth_specular_2048.jpg",
    "/textures/earth_clouds_1024.png",
  ]) as [THREE.Texture, THREE.Texture, THREE.Texture, THREE.Texture];
  const [colorMap, normalMap, specularMap, cloudsMap] = textures;

  useEffect(() => {
    colorMap.colorSpace = THREE.SRGBColorSpace;
    cloudsMap.colorSpace = THREE.SRGBColorSpace;
    colorMap.anisotropy = 8;
    normalMap.anisotropy = 4;
    specularMap.anisotropy = 4;
    cloudsMap.anisotropy = 4;
    return () => {
      colorMap.dispose();
      normalMap.dispose();
      specularMap.dispose();
      cloudsMap.dispose();
    };
  }, [colorMap, normalMap, specularMap, cloudsMap]);

  const atmosphereMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: ATMOSPHERE_VERTEX,
        fragmentShader: ATMOSPHERE_FRAGMENT,
        transparent: true,
        depthWrite: false,
        side: THREE.FrontSide,
      }),
    [],
  );

  useEffect(() => {
    return () => {
      atmosphereMaterial.dispose();
    };
  }, [atmosphereMaterial]);

  // Initial orientation framing Europe / Africa / Asia (EuroSAT region)
  const baseRotationY = -1.75;
  const baseRotationX = 0.28;
  const autoAngleRef = useRef(0);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);

    if (!reducedMotion) {
      autoAngleRef.current += dt * 0.042;
      if (cloudsRef.current) {
        cloudsRef.current.rotation.y += dt * 0.014;
      }
    }

    const pointer = pointerRef.current ?? { x: 0, y: 0 };
    const scrollProgress = scrollProgressRef.current ?? 0;

    // Gentle damped pointer response (max ~6 degrees = ~0.105 rad)
    const targetRotY =
      baseRotationY +
      autoAngleRef.current +
      pointer.x * 0.105 +
      scrollProgress * 0.42;
    const targetRotX =
      baseRotationX +
      pointer.y * 0.085 -
      scrollProgress * 0.08;

    if (groupRef.current) {
      const damp = reducedMotion ? 1 : 1 - Math.exp(-4.5 * dt);
      groupRef.current.rotation.y = THREE.MathUtils.lerp(
        groupRef.current.rotation.y,
        targetRotY,
        damp,
      );
      groupRef.current.rotation.x = THREE.MathUtils.lerp(
        groupRef.current.rotation.x,
        targetRotX,
        damp,
      );
    }
  });

  return (
    <group ref={groupRef} rotation={[baseRotationX, baseRotationY, -0.14]}>
      {/* Main Earth sphere using NASA Blue Marble textures */}
      <mesh ref={earthRef}>
        <sphereGeometry args={[2.18, 72, 72]} />
        <meshPhongMaterial
          map={colorMap}
          normalMap={normalMap}
          normalScale={new THREE.Vector2(0.45, 0.45)}
          specularMap={specularMap}
          specular={new THREE.Color("#4B749F")}
          shininess={16}
        />
      </mesh>

      {/* Subtle cloud deck */}
      <mesh ref={cloudsRef}>
        <sphereGeometry args={[2.208, 64, 64]} />
        <meshLambertMaterial
          map={cloudsMap}
          transparent
          opacity={0.34}
          depthWrite={false}
        />
      </mesh>

      {/* Whisper-soft natural Fresnel atmospheric rim */}
      <mesh material={atmosphereMaterial}>
        <sphereGeometry args={[2.24, 64, 64]} />
      </mesh>
    </group>
  );
}
