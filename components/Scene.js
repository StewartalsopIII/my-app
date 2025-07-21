'use client'

import { Canvas, useFrame, extend, useThree } from '@react-three/fiber'
import { OrbitControls, Box, Sphere, Float, shaderMaterial, PositionalAudio, useGLTF, Environment } from '@react-three/drei'
import { useRef, useEffect, Suspense, useMemo } from 'react'
import * as THREE from 'three'

// ----- Custom Psychedelic Shader Material -----
const PsychedelicMaterial = shaderMaterial(
  { uTime: 0 },
  /* glsl */`
    uniform float uTime;
    varying vec3 vNormal;
    varying vec3 vPos;

    void main() {
      vNormal = normal;
      vPos = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  /* glsl */`
    precision highp float;
    uniform float uTime;
    varying vec3 vNormal;
    varying vec3 vPos;

    void main() {
      // Only affect the face pointing roughly toward +Z (toward the camera in this scene)
      float frontFactor = clamp(dot(normalize(vNormal), vec3(0.0, 0.0, 1.0)), 0.0, 1.0);

      // Flashing intensity
      float flash = abs(sin(uTime * 5.0));

      // Psychedelic rainbow based on time and position
      vec3 color = vec3(
        sin(uTime + vPos.x * 5.0) * 0.5 + 0.5,
        sin(uTime + vPos.y * 5.0 + 2.094) * 0.5 + 0.5,
        sin(uTime + vPos.z * 5.0 + 4.188) * 0.5 + 0.5
      );

      color *= flash * frontFactor * 3.0; // stronger brightness for bloom

      float alpha = frontFactor; // fade out non-front faces so base shows through
      gl_FragColor = vec4(color, alpha);
    }
  `
)

// Make the material available as <psychedelicMaterial /> JSX tag
extend({ PsychedelicMaterial })

function RotatingBox({ position }) {
  const meshRef = useRef()
  
  useFrame((state, delta) => {
    if (meshRef.current) {
      meshRef.current.rotation.x += delta * 0.5
      meshRef.current.rotation.y += delta * 0.2
    }
  })

  return (
    <Box ref={meshRef} position={position} scale={1.5}>
      {/* Metallic, low-roughness material that picks up HDRI reflections */}
      <meshStandardMaterial
        color="#bbbbbb"
        metalness={1}
        roughness={0.5}
        emissive="#cccccc"
        emissiveIntensity={3}
      />
    </Box>
  )
}

function FloatingSphere({ position }) {
  return (
    <Float speed={1.5} rotationIntensity={1} floatIntensity={2}>
      <Sphere position={position} scale={1.2}>
        <meshStandardMaterial
          color="lightblue"
          emissive="lightblue"
          emissiveIntensity={2.5}
          roughness={0.6}
        />
      </Sphere>
    </Float>
  )
}

function BackgroundPyramid({ position, scale }) {
  const materialRef = useRef()

  // Update shader uniform every frame for animation
  useFrame(({ clock }) => {
    if (materialRef.current) {
      materialRef.current.uTime = clock.elapsedTime
    }
  })

  // A square-based pyramid using cone geometry with 4 radial segments
  return (
    <>
      {/* Base metallic pyramid that reflects the HDRI */}
      <mesh position={position} scale={scale}>
        <coneGeometry args={[2, 3, 4]} />
        <meshStandardMaterial
          color="#bbbbbb"
          metalness={1}
          roughness={0.3}
          emissive="#bbbbbb"
          emissiveIntensity={3}
        />
      </mesh>

      {/* Transparent psychedelic overlay only on the front face */}
      <mesh position={position} scale={scale}>
        <coneGeometry args={[2, 3, 4]} />
        <psychedelicMaterial
          ref={materialRef}
          transparent
          depthWrite={false}
          attach="material"
        />
      </mesh>
    </>
  )
}

// ----- Homer Simpson model -----
function HomerCharacter({ position, scale }) {
  const { scene } = useGLTF('/models/homer_simpson.glb')
  const cloned = useMemo(() => scene.clone(), [scene])

  // Boost emissive so bloom picks it up
  useEffect(() => {
    cloned.traverse((child) => {
      if (child.isMesh) {
        child.material = child.material.clone()
        child.material.emissive = new THREE.Color('#ffff00') // yellow glow
        child.material.emissiveIntensity = 4
        child.material.metalness = 0.2
        child.material.roughness = 0.8
      }
    })
  }, [cloned])

  return <primitive object={cloned} position={position} scale={scale} />
}

useGLTF.preload('/models/homer_simpson.glb')

// ----- Disco Ball -----
function DiscoBall({ position, radius = 0.4 }) {
  const ref = useRef()

  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.y += delta * 0.8
  })

  return (
    <Sphere ref={ref} args={[radius, 32, 32]} position={position}>
      <meshStandardMaterial
        color="#ffffff"
        metalness={1}
        roughness={0.3}
        emissive="#ffffff"
        emissiveIntensity={6}
      />
    </Sphere>
  )
}

export default function Scene() {
  return (
    <div style={{ width: '100%', height: '100vh' }}>
      <Canvas camera={{ position: [0, 0, 8] }}>
        
        {/* Suspense fallback (optional) */}
        <Suspense fallback={null}>
          <ambientLight intensity={0.2} />
          <pointLight position={[10, 10, 10]} />
          
          <RotatingBox position={[-2, 0, 0]} />
          <FloatingSphere position={[2, 0, 0]} />
          {/* Pyramid in the background */}
          <BackgroundPyramid position={[0, -1.5, -6]} scale={5} />

          {/* Homer Simpson 5× larger on the right of the pyramid */}
          <HomerCharacter position={[5, -1, -6]} scale={7.5} />
          {/* Disco ball above Homer's head */}
          <DiscoBall position={[5, 2.5, -6]} />
          
          <OrbitControls enableDamping dampingFactor={0.05} />

          {/* HDRI environment lighting */}
          <Environment files="/hdri/venice_sunset_1k.hdr" background intensity={0.5} />

        </Suspense>
      </Canvas>
    </div>
  )
}