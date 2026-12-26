import * as THREE from 'three';
import { createGridArena, type GridArenaSceneObjects } from './gridArena';

export interface VisibleRegion {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/**
 * Abstraction for playable 3D map renderers.
 * Currently backed by `GridArenaMapRenderer`; future `MobaMapRenderer` will implement this contract.
 */
export interface MapRenderer {
  load(parentGroup: THREE.Group, accentsVisible: boolean): void;
  dispose(): void;
  groundHeightAt(x: number, z: number): number;
  setVisibleRegion(region: VisibleRegion): void;
  setAccentsVisible(visible: boolean): void;
  getRoot(): THREE.Object3D | null;
}

export class GridArenaMapRenderer implements MapRenderer {
  private arena: GridArenaSceneObjects | null = null;
  private visibleRegion: VisibleRegion | null = null;

  public load(parentGroup: THREE.Group, accentsVisible: boolean): void {
    if (!this.arena) {
      this.arena = createGridArena();
      this.arena.accentGroup.visible = accentsVisible;
      parentGroup.add(this.arena.root);
    } else {
      this.arena.accentGroup.visible = accentsVisible;
    }
  }

  public dispose(): void {
    this.arena?.dispose();
    this.arena = null;
  }

  public groundHeightAt(_x: number, _z: number): number {
    return 0;
  }

  public setVisibleRegion(region: VisibleRegion): void {
    this.visibleRegion = region;
  }

  public getVisibleRegion(): VisibleRegion | null {
    return this.visibleRegion;
  }

  public setAccentsVisible(visible: boolean): void {
    if (this.arena) {
      this.arena.accentGroup.visible = visible;
    }
  }

  public getRoot(): THREE.Object3D | null {
    return this.arena?.root ?? null;
  }
}
