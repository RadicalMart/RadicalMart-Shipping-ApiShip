/*
 * @package     RadicalMart Package
 * @subpackage  com_radicalmart
 * @version     __DEPLOY_VERSION__
 * @author      RadicalMart Team - radicalmart.ru
 * @copyright   Copyright (c) 2026 RadicalMart. All rights reserved.
 * @license     GNU/GPL license: https://www.gnu.org/copyleft/gpl.html
 * @link        https://radicalmart.ru/
 */

"use strict";

/**
 * @typedef {Object} MessagesServiceConfig
 * @property {string|null} [prefix] Prefix added to messages.
 * @property {object|null} [owner] External owner instance (context).
 *
 * @property {HTMLElement|null} [messages_container] Container for Joomla messages.
 * @property {HTMLElement|null} [error] Element for error output.
 * @property {HTMLElement|null} [success] Element for success output.
 * @property {HTMLElement|null} [loading] Loading indicator element.
 *
 * @property {(error: Error, owner: object|null, service: MessagesService) => (Error|false|void)} [onBeforeError]
 * @property {(error: Error, owner: object|null, service: MessagesService) => void} [onAfterError]
 *
 * @property {(message: string, owner: object|null, service: MessagesService) => (string|false|void)} [onBeforeSuccess]
 * @property {(message: string, owner: object|null, service: MessagesService) => void} [onAfterSuccess]
 */

export default class MessagesService {
	/**
	 * @param {MessagesServiceConfig} [config={}]
	 */
	constructor(config = /** @type {MessagesServiceConfig} */ ({})) {
		this.prefix = config.prefix || null;
		this.owner = config.owner || null;

		this.el_messages_container = config.messages_container || null;
		this.el_error = config.error || null;
		this.el_success = config.success || null;
		this.el_loading = config.loading || null;

		this.onBeforeError = config.onBeforeError || null;
		this.onAfterError = config.onAfterError || null;

		this.onBeforeSuccess = config.onBeforeSuccess || null;
		this.onAfterSuccess = config.onAfterSuccess || null;
	}

	/**
	 * Displays an error message in the configured container or fallback output.
	 *
	 * @param {Error|string} error Error instance or plain error message.
	 * @param {boolean} append Append message;
	 * @param {number} timeout  The milliseconds before the message self-destruct.
	 * @param {boolean|bool|true|false} prefix  The milliseconds before the message self-destruct.
	 */
	error(error, append = false, timeout = 30000, prefix = true) {
		error = (error instanceof Error) ? error : new Error(error);
		if (error.request_aborted) {
			return;
		}

		if (this.onBeforeError) {
			let result = this.onBeforeError(error, this.owner, this);

			if (result === false) {
				return;
			}

			if (result instanceof Error) {
				error = result;
			}
		}

		error.message = this.getFullMessage(error.message, prefix);
		console.error(error);
		if (error.debug) {
			console.debug(error.debug);
		}

		if (this.el_messages_container) {
			this.el_messages_container.style.display = '';
			Joomla.renderMessages({error: [error.message]}, this.el_messages_container, append, timeout);
		} else if (this.el_error) {
			this.el_error.innerText = error.message;
			this.el_error.style.display = '';
		} else {
			Joomla.renderMessages({error: [error.message]}, '#system-message-container', append, timeout);
		}

		if (this.onAfterError) {
			this.onAfterError(error, this.owner, this);
		}
	}

	/**
	 * Displays a success message in the configured container or fallback output.
	 *
	 * @param {string} message Success message text.
	 * @param {boolean} append Append message;
	 * @param {number}timeout  The milliseconds before the message self-destruct.
	 * @param {boolean|bool|true|false} prefix  The milliseconds before the message self-destruct.
	 */
	success(message, append = false, timeout = 30000, prefix = true) {
		if (message.length === 0) {
			return;
		}

		if (this.onBeforeSuccess) {
			let result = this.onBeforeSuccess(message, this.owner, this);

			if (result === false) {
				return;
			}

			if (typeof result === 'string') {
				message = result;
			}
		}

		let full_message = this.getFullMessage(message, prefix);
		console.debug(full_message);

		if (this.el_messages_container) {
			this.el_messages_container.style.display = '';
			Joomla.renderMessages({success: [message]}, this.el_messages_container, append, timeout);
		} else if (this.el_success) {
			this.el_success.innerText = message;
			this.el_success.style.display = '';
		} else {
			Joomla.renderMessages({success: [full_message]}, '#system-message-container', append, timeout);
		}

		if (this.onAfterSuccess) {
			this.onAfterSuccess(full_message, this.owner, this);
		}
	}

	/**
	 * Shows or hides the configured loading indicator element.
	 *
	 * @param {boolean} show Controls loading visibility state.
	 */
	loading(show = true) {
		if (!this.el_loading) {
			return;
		}

		this.el_loading.style.display = (show) ? '' : 'none'
	}

	/**
	 * Shows or hides Joomla Core Loader element.
	 *
	 * @param {boolean} show Controls loader visibility state.
	 */
	loader(show = true) {
		let current = document.querySelector('joomla-core-loader');
		if (show && !current) {
			document.body.appendChild(document.createElement('joomla-core-loader'));
		}

		if (!show && current) {
			current.remove();
		}
	}

	/**
	 * Clears all configured message outputs and hides related elements.
	 */
	clean() {
		if (this.el_messages_container) {
			this.el_messages_container.innerHtml = '';
			this.el_messages_container.style.display = 'none';
		}
		if (this.el_success) {
			this.el_success.style.display = 'none';
			this.el_success.innerText = '';
		}
		if (this.el_error) {
			this.el_error.style.display = 'none';
			this.el_error.innerText = '';
		}
	}

	/**
	 * Remove all Joomla messages in container.
	 */
	removeMessages() {
		Joomla.removeMessages(document.querySelector((this.el_messages_container) ?
			this.el_messages_container : '#system-message-container'));
	}

	/**
	 * Builds a full message string with optional prefix.
	 *
	 * @param {string} message Source message text.
	 * @param {boolean|bool|true|false} prefix  The milliseconds before the message self-destruct.
	 */
	getFullMessage(message, prefix = true) {
		if (message.length === 0) {
			message = 'Unknown';
		}

		if (!prefix || !this.prefix) {
			return message;
		}

		if (!message.startsWith(this.prefix + ':')) {
			message = this.prefix + ': ' + message
		}

		return message;
	}
}