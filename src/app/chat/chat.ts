import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Client, StompSubscription } from '@stomp/stompjs';

@Component({
  selector: 'app-chat',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './chat.html',
  styleUrls: ['./chat.css']
})
export class Chat implements OnInit, OnDestroy {
  private stompClient?: Client;
  private subscription?: StompSubscription;

  currentUserId = 1;
  otherUserId = 2;

  messages: Message[] = [];
  newMessage = '';

  ngOnInit(): void {
    this.connect();
  }

  ngOnDestroy(): void {
    this.disconnect();
  }

  connect(): void {
    this.stompClient = new Client({
      brokerURL: 'ws://localhost:8080/ws-chat',
      reconnectDelay: 5000,
    });    

    this.stompClient.onConnect = () => {
      console.log('Connected to WebSocket');
      this.loadConversation();
      this.subscribeToUserChannel();
    };

    this.stompClient.onStompError = frame => {
      console.error('Broker error:', frame.headers['message']);
      console.error('Details:', frame.body);
    };

    this.stompClient.activate();
  }

  disconnect(): void {
    this.subscription?.unsubscribe();
    this.stompClient?.deactivate();
  }

  private subscribeToUserChannel() {
    this.subscription = this.stompClient?.subscribe(
      `/queue/messages-${this.currentUserId}`,
      message => {
        if (message.body) {
          const m = JSON.parse(message.body);
    
          const msg: Message = {
            id: m.id,
            fromId: m.expediteur.id,
            toId: m.destinataire.id,
            text: m.texte,
            createdAt: m.createdAt
          };
    
          if (!this.messages.find(m2 => m2.id === msg.id)) {
            this.messages.push(msg);
          }
        }
      }
    );
      
  }

  private loadConversation() {
    if (!this.currentUserId || !this.otherUserId) return;
    fetch(`http://localhost:8080/api/conversations?a=${this.currentUserId}&b=${this.otherUserId}`)
      .then(res => res.json())
      .then((msgs: any[]) => {
        this.messages = msgs
          .map(m => ({
            id: m.id,
            fromId: m.expediteur.id,
            toId: m.destinataire.id,
            text: m.texte,
            createdAt: m.createdAt
          }))
          .sort((a, b) => new Date(a.createdAt || '').getTime() - new Date(b.createdAt || '').getTime());
      })
      .catch(err => console.error('Erreur chargement conversation', err));
  }  

  sendMessage(): void {
    if (!this.newMessage.trim() || !this.stompClient?.connected) return;

    const payload: Message = {
      fromId: this.currentUserId,
      toId: this.otherUserId,
      text: this.newMessage
    };

    this.stompClient.publish({
      destination: '/app/chat.send',
      body: JSON.stringify(payload)
    });

    this.messages.push(payload);
    this.newMessage = '';
  }

  onUserChange(): void {
    this.otherUserId = this.currentUserId === 1 ? 2 : 1;

    this.subscription?.unsubscribe();

    if (this.stompClient?.connected) {
      this.subscribeToUserChannel();
    }

    this.loadConversation();
  }
}