import * as THREE from 'three';
import { BIN, BIN_LAYOUT } from '../../config/bins';
import { BinBody } from './BinBody';
import { BinLid } from './BinLid';
import { Cable } from './Cable';
import { EnclosureBox } from './EnclosureBox';
import { GarbageFill } from './GarbageFill';
import { SensorModule } from './SensorModule';

export class TrashBin {
  readonly root = new THREE.Group();
  readonly id: 1 | 2;
  readonly body: BinBody;
  readonly lid: BinLid;
  readonly sensor: SensorModule;
  readonly box: EnclosureBox;
  readonly garbage: GarbageFill;
  readonly cable: Cable;
  readonly clickables: THREE.Object3D[] = [];

  constructor(id: 1 | 2, x: number, blobs: number) {
    this.id = id;
    this.root.position.x = x;
    this.root.name = `bin${id}`;

    this.body = new BinBody(id);
    this.lid = new BinLid();
    this.sensor = new SensorModule();
    this.box = new EnclosureBox();
    this.garbage = new GarbageFill(id * 1013, blobs);
    this.cable = new Cable();

    this.lid.sensorAnchor.add(this.sensor.group);
    this.root.add(this.body.group, this.lid.pivot, this.box.group, this.garbage.group);
    this.root.add(this.cable.mesh);

    this.root.traverse((o) => {
      o.userData['binId'] = id;
      if (o.userData['action']) this.clickables.push(o);
    });
  }

  update(dt: number, time: number, fill: number, distance: number, cutaway = 0): void {
    this.body.setCutaway(cutaway);
    this.lid.setCutaway(cutaway);
    this.sensor.group.visible = true;
    this.lid.update(dt);
    this.cable.update(this.lid.pivot, this.root);
    this.garbage.setFill(fill);
    this.garbage.update(dt, time);
    this.sensor.setDistance(distance);
    this.sensor.update(dt, time);
    this.box.update(dt);
    this.body.pedal.rotation.x = BIN.pedal.rest + this.lid.anim.value * 0.085;
  }
}

export const LAYOUT = BIN_LAYOUT;
