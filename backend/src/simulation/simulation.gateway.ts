import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { Server } from 'socket.io';

@WebSocketGateway({ cors: { origin: '*' } })
export class SimulationGateway {
  private readonly logger = new Logger(SimulationGateway.name);

  @WebSocketServer()
  server: Server;

  @SubscribeMessage('start_simulation')
  handleStart(
    @MessageBody() data: { driverId: number; interval?: number },
    @ConnectedSocket() client: any,
  ) {
    this.logger.log(`Client connected, starting simulation for driver ${data.driverId}`);
    return { event: 'simulation_started', data: { driverId: data.driverId } };
  }

  @SubscribeMessage('stop_simulation')
  handleStop(@ConnectedSocket() client: any) {
    this.logger.log('Client requested stop');
    return { event: 'simulation_stopped' };
  }

  sendOrder(payload: any) {
    this.emit('new_order', payload);
  }

  sendLog(payload: any) {
    this.emit('log', payload);
  }

  sendSummary(payload: any) {
    this.emit('summary', payload);
  }

  private emit(event: string, data: any) {
    if (!this.server) return;
    this.server.emit(event, data);
  }
}
