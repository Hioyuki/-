import { Canvas } from "./components/Canvas";
import { Toolbar } from "./components/Toolbar";
import { COLOR_CHOICES, useMindMap } from "./hooks/useMindMap";
import { downloadJSON, readJSONFile } from "./utils/file";
import "./App.css";

function App() {
  const {
    nodes,
    selectedId,
    setSelectedId,
    addChild,
    addSibling,
    updateText,
    moveNode,
    reparentNode,
    setColor,
    copyNode,
    pasteNode,
    hasClipboard,
    deleteNode,
    resetAll,
    replaceAll,
    rootId,
  } = useMindMap();

  return (
    <div className="mm-app">
      <Toolbar
        hasSelection={selectedId !== null}
        colors={COLOR_CHOICES}
        selectedColor={nodes.find((n) => n.id === selectedId)?.color}
        onAddChild={() => selectedId && addChild(selectedId)}
        onDelete={() => selectedId && deleteNode(selectedId)}
        onColorChange={(color) => selectedId && setColor(selectedId, color)}
        onExport={() => downloadJSON(nodes)}
        onImport={async (file) => {
          try {
            replaceAll(await readJSONFile(file));
          } catch {
            alert("読み込みに失敗しました。正しいJSONファイルを選択してください。");
          }
        }}
        onReset={resetAll}
      />
      <Canvas
        nodes={nodes}
        selectedId={selectedId}
        rootId={rootId}
        onSelect={setSelectedId}
        onTextChange={updateText}
        onMove={moveNode}
        onReparent={reparentNode}
        onAddChild={addChild}
        onAddSibling={addSibling}
        onDelete={deleteNode}
        canPaste={hasClipboard}
        onCopy={copyNode}
        onPaste={pasteNode}
      />
    </div>
  );
}

export default App;
