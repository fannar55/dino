// Egill's painted smile in egill.glb faces +X. Use its bind coordinates, shared by
// all three LODs, so the lips travel with the head even when he's riding or tilted.
// He can raise his brows on a question and smile as he laughs. Two millimetres
// at the corners, three above the lids. At rest the model is untouched.
const lowerLip = `
  if ( position.x > .081 && uExpression.x > .001 && position.y > .934 && position.y < .988 ) {
    float brow = smoothstep(.934, .952, position.y) * (1. - smoothstep(.963, .988, position.y));
    brow *= 1. - smoothstep(.018, .035, abs(abs(position.z) - .045));
    transformed.y += .0031 * brow * uExpression.x;
  }
  if ( position.x > .091 && uExpression.y > .001 && abs(position.y - .85) < .032 ) {
    float corner = (1. - smoothstep(.007, .023, abs(abs(position.z) - .035)))
      * (1. - smoothstep(.005, .032, abs(position.y - .85)));
    transformed.y += .0023 * corner * uExpression.y;
  }
  if ( uSpeech > 0.001 && position.x > .081 && position.y < .875 ) {
    float lower = 1.0 - smoothstep(.838, .850, position.y);
    float chin = lower * smoothstep(.772, .82, position.y)
      * (1.0 - smoothstep(.012, .056, abs(position.z)));
    transformed.y -= .008 * uSpeech * chin;
    transformed.x -= .002 * uSpeech * chin;
  }
`;

const smile = `
  if ( uSpeech > .01 && vBindPos.x > .101 && abs(vBindPos.y - .843) < .022 ) {
    float u = (vBindPos.z + .0007) / (.034 - .004 * uSpeech);
    float arch = .8428 + .0053 * u * u;
    float y = vBindPos.y - arch;
    float radius = max(0., 1. - u*u);
    float height = (.00045 + .0098 * uSpeech) * radius;
    float top = height * .32;
    float edge = min(top - y, y + height * .68);
    float aa = .00055 + .0007 * uSpeech;
    float inside = smoothstep(-aa, aa, edge) * smoothstep(0., .19, radius);
    float v = (top - y) / max(height, .0001);
    vec3 lip = mix(vec3(.077,.012,.014), vec3(.34,.056,.055),
      smoothstep(.48,.91,v) * (1. - smoothstep(.18,.85,abs(u))));
    float teeth = smoothstep(.45,.84,uSpeech) * (1.-smoothstep(.59,.87,abs(u)))
      * (1.-smoothstep(.11,.29,v));
    lip = mix(lip, vec3(.85,.65,.49), teeth * .89);
    diffuseColor.rgb = mix(diffuseColor.rgb, lip, inside * smoothstep(.01,.17,uSpeech));
  }
`;

// Storybook materials are cached across scenes. Only the boy needs his own
// uniform, never write to the cached material or add a mesh or a draw pass.
export function egillSpeech(model) {
  const amount = { value: 0 };
  const expression = { value: new Float32Array(2) };
  const materials = [];
  model.traverse(o => {
    if (!o.isSkinnedMesh || o.material?.name !== 'Egill skin') return;
    const source = o.material;
    const mat = source.clone();
    mat.customProgramCacheKey = () => source.customProgramCacheKey() + '-egill-speech';
    mat.onBeforeCompile = (shader, renderer) => {
      source.onBeforeCompile(shader, renderer);
      // The pawn in Háls og hali uses a plain GLB material. In the story,
      // reuse the bind coordinates already sent to the eye shader.
      if (!shader.fragmentShader.includes('varying vec3 vBindPos;')) {
        shader.vertexShader = 'varying vec3 vBindPos;\n' + shader.vertexShader
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBindPos = position;');
        shader.fragmentShader = 'varying vec3 vBindPos;\n' + shader.fragmentShader;
      }
      shader.uniforms.uSpeech = amount;
      shader.uniforms.uExpression = expression;
      shader.vertexShader = 'uniform float uSpeech;\nuniform vec2 uExpression;\n' + shader.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>' + lowerLip);
      shader.fragmentShader = 'uniform float uSpeech;\n' + shader.fragmentShader
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>' + smile);
    };
    o.material = mat;
    materials.push(mat);
  });
  return {
    update(open, brow = 0, smile = 0) {
      amount.value = Math.min(1, Math.max(0, open) * 1.18) ** 1.18;
      expression.value[0] = brow;
      expression.value[1] = smile;
    },
    dispose() { for (const mat of materials) mat.dispose(); },
  };
}
