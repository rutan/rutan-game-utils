import * as annotation from '@rutan/rm-plugin-annotation';
import {
  defineNumberParameter,
  defineStruct,
  defineStructParameter,
  type StructValue,
} from '@rutan/rm-plugin-annotation';

// Keep an actual module reference so both resolution modes check the declaration entry.
export const api: typeof annotation = annotation;

const Point = defineStruct({
  name: 'Point',
  parameters: [defineNumberParameter({ name: 'x', default: 0 })],
});

export const point: StructValue<typeof Point> = { x: 1 };
export const parameter = defineStructParameter({ name: 'point', struct: Point, default: { x: 0 } });
