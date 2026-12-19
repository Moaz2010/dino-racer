# Usage inside execute_python: exec(open(MK).read()); await mkbp(...)
BT = 'BlueprintToolsets.BlueprintToolset.'
async def mkbp(folder, name, parent, variables=(), interfaces=(), fns=(), pure=()):
    path = folder + '/' + name + '.' + name
    out = []
    if not unreal.EditorAssetLibrary.does_asset_exist(folder + '/' + name):
        await call_tool(BT + 'Create', folderPath=folder, assetName=name, assetType={'refPath': parent})
        out.append('created')
    bp = {'refPath': path}
    for i in interfaces:
        await call_tool(BT + 'AddInterface', blueprint=bp, interfaceClass={'refPath': i})
    for v in variables:
        n, t = v[0], v[1]
        opts = {}
        if len(v) > 2 and v[2] is not None:
            opts['defaultValue'] = v[2]
        try:
            await call_tool(BT + 'AddVariable', blueprint=bp, variableName=n, typeName=t, options=opts)
        except Exception as e:
            out.append('var ' + n + ': ' + str(e)[:200])
    for f in fns:
        try:
            await call_tool(BT + 'AddFunctionGraph', blueprint=bp, graphName=f, flags={'bIsPure': f in pure})
        except Exception as e:
            out.append('fn ' + f + ': ' + str(e)[:200])
    return ' | '.join(out) or 'ok'
