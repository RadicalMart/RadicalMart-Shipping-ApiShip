/*
 * @package     RadicalMart Shipping ApiShip Plugin
 * @subpackage  plg_radicalmart_shipping_apiship
 * @version     __DEPLOY_VERSION__
 * @author      RadicalMart Team - radicalmart.ru
 * @copyright   Copyright (c) 2026 RadicalMart. All rights reserved.
 * @license     GNU/GPL license: https://www.gnu.org/copyleft/gpl.html
 * @link        https://radicalmart.ru/
 */

"use strict";

import JoomlaAjax from "../utils/joomla-ajax.es6";
import MessagesService from "../utils/messages.es6";
import {ClassLoaderUtil} from "../utils/class-loader.es6";
import {ElementsUtil} from "../utils/elements.es6";
import {EventsUtil} from "../utils/events.es6";

class RadicalMartShippingApiShipFieldWebhook {
	initialize = false;

	initialization(el_container) {
		if (this.initialize) {
			return;
		}

		this.attribute = 'radicalmart-shipping-apiship-field-webhook';
		this.el_container = el_container;
		this.messages = new MessagesService({prefix: 'ApiShip', owner: this});

		let options = Joomla.getOptions('plg_radicalmart_shipping_apiship.field.webhook');
		if (!options?.controller) {
			return;
		}

		this.el_button = ElementsUtil.getElementByAttribute(this.attribute, 'button', el_container);
		this.el_input = /** @type {HTMLInputElement} */ (
			ElementsUtil.getElementByAttribute(this.attribute, 'input', el_container));
		this.shipping = parseInt(el_container.getAttribute('data-shipping'), 10);
		if (!this.el_button || !this.el_input || !this.shipping) {
			return;
		}

		try {
			this.ajax = new JoomlaAjax(options.controller, false);
			this.buttonDisplay();
			this.el_button.addEventListener('click', (event) => {
				event.preventDefault();
				this.createWebhook().then();
			});

			this.initialize = true;
			EventsUtil.triggerCustomEvent('onRadicalMartShippingApiShipFieldWebhookAfterInitialization',
				{instance: this}, el_container, this.constructor.name);
		} catch (error) {
			this.messages.error(error);
		}
	}

	async createWebhook() {
		this.el_button.setAttribute('disabled', '');

		try {
			let response = await this.ajax.sendAjax('createWebhook', {shipping: this.shipping});
			this.el_input.value = response.url;
			this.buttonDisplay();
		} catch (error) {
			this.messages.error(error);
		} finally {
			this.el_button.removeAttribute('disabled');
		}
	}

	buttonDisplay() {
		this.el_button.style.display = (this.el_input.value === this.el_container.getAttribute('data-needle'))
			? 'none' : '';
	}
}

// Loader
document.addEventListener('DOMContentLoaded', () => {
	ClassLoaderUtil.toElements(
		ElementsUtil.getElementsByAttribute('radicalmart-shipping-apiship-field-webhook', 'container'),
		RadicalMartShippingApiShipFieldWebhook
	).forEach((item) => {
		item.instance.initialization(item.target);
	});
});
