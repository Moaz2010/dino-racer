// OWNER: B (world). Lava for Unreal: the body of the Custom node in M_Lava (created by
// unreal/Scripts/b_create_lava_material.py, which pastes this file into the node).
// A line-for-line port of the web lava shader (src/world/lava.js): domain-warped fractal noise, dark crust
// plates, glowing cracks, molten rivers and a breathing pulse. No textures.
//
// Custom node inputs (names must match):
//   UV         float2  absolute world position XY / 3000 (one noise tile per 30 m, like the web floor)
//   Time       float   seconds (Time node)
//   FlowSpeed  float   0.35
//   HotColor   float3  linear (1.0, 0.102, 0.005)  = web 0xff5a10
//   CoolColor  float3  linear (0.023, 0.004, 0.002) = web 0x2a0c05
//   Glow       float   1.0 (overall brightness; above 1 blooms more)
// Output: float3, into Emissive Color of an Unlit material. Values above 1.0 make Unreal's bloom glow.
//
// Unreal's Custom node is one function body, so the helper functions live in a struct (a known UE trick).

struct LavaFns
{
    // Cheap value noise.
    float Hash(float2 p) { return frac(sin(dot(p, float2(127.1, 311.7))) * 43758.5453); }
    float Noise(float2 p)
    {
        float2 i = floor(p);
        float2 f = frac(p);
        float2 u = f * f * (3.0 - 2.0 * f);
        return lerp(lerp(Hash(i), Hash(i + float2(1.0, 0.0)), u.x),
                    lerp(Hash(i + float2(0.0, 1.0)), Hash(i + float2(1.0, 1.0)), u.x), u.y);
    }
    float Fbm(float2 p)
    {
        float v = 0.0;
        float a = 0.5;
        [unroll] for (int k = 0; k < 4; k++) { v += a * Noise(p); p *= 2.0; a *= 0.5; }
        return v;
    }
    // Ridged noise: thin bright lines where the noise crosses 0.5 (cracks between the crust plates).
    float Cracks(float2 p)
    {
        float v = 0.0;
        float a = 0.6;
        [unroll] for (int k = 0; k < 3; k++) { v += a * pow(1.0 - abs(Noise(p) * 2.0 - 1.0), 8.0); p *= 2.1; a *= 0.5; }
        return v;
    }
};
LavaFns L;

float2 uv = UV;
float2 flow = float2(1.0, 0.6) * Time * FlowSpeed * 0.35;
// Domain warp: bend the coordinates with another noise so the lava swirls instead of sliding.
float2 warp = float2(L.Fbm(uv * 0.7 + flow), L.Fbm(uv * 0.7 - flow + 4.3));
float n = L.Fbm(uv + warp * 1.6 + flow);

// Molten lava where n is low, cooled dark crust plates where n is high.
float crust = smoothstep(0.33, 0.47, n);
float pulse = 0.85 + 0.15 * sin(Time * 1.7 + n * 9.0);                       // the heat breathes
float hottest = 1.0 - smoothstep(0.12, 0.3, n);
float3 molten = lerp(HotColor, float3(1.0, 0.6, 0.3), hottest) * 1.5 * pulse;
float3 rock = CoolColor * (0.4 + 0.5 * L.Fbm(uv * 3.0));
float3 color = lerp(molten, rock, crust);
color += HotColor * L.Cracks(uv * 1.8 + warp) * crust * 1.8 * pulse;            // glowing cracks
return color * Glow;
